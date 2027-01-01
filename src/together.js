// Playing together (docs/server-plan.md, section 4): friends' dragons, the messages between the games, and the leader
// that keeps everyone in step. src/room.js carries the messages; the server can't read them.
import * as THREE from 'three';
import { COLORS, Dragon } from './dragon.js';
import { Kid, spot } from './kid.js';
import { STOPS_AT } from './island.js';
import { LANDS } from './lands.js';
import { PER_ISLAND } from './lessons.js';
import { PLAYERS, Room, newRoomCode, readRoomCode } from './room.js';
import { SERVER, serverAddress } from './address.js';
import { cloud } from './stores.js';
import { b64, random } from './vault.js';
import { ITEM, outfit } from './wardrobe.js';
import { clamp, damp, lerp } from './util.js';

/** Games with another major version don't play together (plan 4.8). */
export const VERSION = 1;
export const STICKERS = { heart: '❤️', thumb: '👍', dragon: '🐉', fire: '🔥', star: '⭐', clap: '👏' };
const LOOK = ['color', 'hat', 'neck', 'face', 'look', 'skin', 'hair', 'top', 'dye', 'cap', 'back'];
const DOING = ['camp', 'stop', 'wait', 'walk', 'sleep'];
/** A parent turned playing together on, on this device. Not part of the save, so it doesn't travel to other devices. */
const SWITCH = 'dragon-island-together';
/** The room this tab is in, so a reload comes back to the same seat. */
const HERE = 'dragon-island-room';
/** Where friends stand at a stop or in the camp, beside and behind the player's own dragon: [x, z]. Closer together on an upright screen. */
const SPOTS = { wide: [[-4.4, -3.4], [4.6, -3.8], [0.2, -7]], tall: [[-3, -4.8], [3.2, -5.2], [0.2, -8.4]] };
/** Their lanes while walking, beside the path. */
const LANES = [-2.4, 2.4, 0];
/** Moves are played back this late, and glide between, so they look smooth on mobile data (plan 4.7). */
const BEHIND = 200;
/** How long a game listens after joining before it may lead. */
const FRESH = 2500;

const store = (s) => { try { return globalThis[s] ?? null; } catch { return null; } };
export const togetherOn = () => store('localStorage')?.getItem(SWITCH) === '1';
export function setTogether(on) { const s = store('localStorage'); if (on) s?.setItem(SWITCH, '1'); else s?.removeItem(SWITCH); }

// ---- Checking what comes in (plan 4.10). Anything else is dropped.
/** Questions the boss asks each child (plan 4.4). */
export const ASKS = 3;
/** A sum as it is shown, such as "7 + 8 = ?" or "12 − ? = 5": digits, signs and spaces only. Empty when it is a picture. */
export const sumOk = (x) => typeof x === 'string' && /^[0-9 +\-−×·=?]{0,30}$/.test(x);
const choicesOk = (x) => Array.isArray(x) && x.length <= 6 && x.every((n) => int(n, 0, 100000));
const int = (x, lo, hi) => Number.isSafeInteger(x) && x >= lo && x <= hi;
const num = (x, lo, hi) => typeof x === 'number' && Number.isFinite(x) && x >= lo && x <= hi;
export const cleanName = (x) => (typeof x === 'string' && /^[\p{L}\p{N} ]{1,12}$/u.test(x) && x.trim() ? x.trim() : null);
export function cleanLook(x) {
  if (!x || typeof x !== 'object') return null; const out = {};
  for (const slot of LOOK) { const v = x[slot]; if (v === null || v === undefined) out[slot] = null; else if (typeof v === 'string' && (slot === 'color' ? Object.hasOwn(COLORS, v) : ITEM[v]?.slot === slot)) out[slot] = v; else return null; }
  return out;
}
/** A message as the game may use it, or null. `t` is its type; the sender's slot comes from the server, never from here. */
export function check(m) {
  if (!m || typeof m !== 'object') return null; const { t } = m;
  if (t === 'hello') { const name = cleanName(m.name), look = cleanLook(m.look); return int(m.v, 0, 999) && name && look && int(m.reach, 0, LANDS.length - 1) && typeof m.wings === 'boolean' ? { t, v: m.v, name, look, reach: m.reach, wings: m.wings } : null; }
  if (t === 'state') return int(m.gen, 0, 1e6) && int(m.land, -1, LANDS.length - 1) && int(m.stop, 0, PER_ISLAND - 1) && int(m.sums, 0, 10) && DOING.includes(m.doing) ? { t, gen: m.gen, land: m.land, stop: m.stop, sums: m.sums, doing: m.doing } : null;
  if (t === 'pose') return num(m.s, -50, 1000) && num(m.lat, -6, 6) && num(m.fly, 0, 1) ? { t, s: m.s, lat: m.lat, fly: m.fly } : null;
  if (t === 'cheer') return Object.hasOwn(STICKERS, m.k) ? { t, k: m.k } : null;
  if (t === 'done') return int(m.gen, 0, 1e6) && int(m.stop, 0, PER_ISLAND - 1) ? { t, gen: m.gen, stop: m.stop } : null;
  if (t === 'plan') {
    if (!(int(m.rev, 0, 1e9) && int(m.gen, 0, 1e6) && ['camp', 'trip', 'boss'].includes(m.phase) && int(m.land, -1, LANDS.length - 1) && int(m.stop, 0, PER_ISLAND - 1))) return null;
    const plan = { t, rev: m.rev, gen: m.gen, phase: m.phase, land: m.land, stop: m.stop }; if (m.phase !== 'boss') return plan;
    const order = Array.isArray(m.order) && m.order.length >= 1 && m.order.length <= PLAYERS && m.order.every((x) => int(x, 0, PLAYERS - 1)) && new Set(m.order).size === m.order.length ? m.order : null;
    return order && int(m.of, 1, ASKS * PLAYERS) && m.of === ASKS * order.length && int(m.k, 0, m.of) && (m.turn === -1 || order.includes(m.turn)) ? { ...plan, order, k: m.k, of: m.of, turn: m.turn } : null;
  }
  // The boss asks in turns (plan 4.4), and a stuck child can ask a friend (plan 4.3). Sums travel as plain numbers and signs, never as words.
  if (t === 'ask') return int(m.k, 0, ASKS * PLAYERS) && sumOk(m.sum) && choicesOk(m.choices) ? { t, k: m.k, sum: m.sum, choices: m.choices } : null;
  if (t === 'solved') return int(m.k, 0, ASKS * PLAYERS) && int(m.answer, -1, 100000) ? { t, k: m.k, answer: m.answer } : null;
  if (t === 'askfriend') return int(m.id, 0, 1e9) && int(m.to, 0, PLAYERS - 1) && sumOk(m.sum) && m.sum && choicesOk(m.choices) && m.choices.length ? { t, id: m.id, to: m.to, sum: m.sum, choices: m.choices } : null;
  if (t === 'reply') return int(m.id, 0, 1e9) && (m.pick === null || int(m.pick, 0, 100000)) ? { t, id: m.id, pick: m.pick } : null;
  if (t === 'thanks') return int(m.id, 0, 1e9) && int(m.to, 0, PLAYERS - 1) && typeof m.right === 'boolean' ? { t, id: m.id, to: m.to, right: m.right } : null;
  if (t === 'move') { const code = readRoomCode(m.code); return code ? { t, code } : null; }
  if (t === 'bye') return { t };
  return null;
}

/** One friend in the room, and their dragon on screen. */
class Friend {
  constructor(slot) { this.slot = slot; this.name = ''; this.state = null; this.poses = []; this.asleep = false; this.dragon = null; this.kid = null; this.s = null; this.lat = 0; }
  /** Builds or dresses the dragon for what the friend's hello said. */
  dress({ name, look, reach, wings, v }) {
    Object.assign(this, { name, look, reach, wings, old: Math.floor(v) !== VERSION });
    if (!this.dragon) { this.dragon = new Dragon(); this.kid = new Kid(); this.group = new THREE.Group(); this.group.add(this.dragon.group, this.kid.group); this.dragon.setEgg(false); }
    const d = this.dragon; if (this.painted !== look.color) { this.painted = look.color; d.paint(look.color ?? 'ember'); d.setEgg(false); }
    d.wear(look); Object.assign(d, { size: 1.1, wantSize: 1.1, wings: wings ? 1 : 0.4 }); d.saddled = wings && !!look.look; d.saddle.visible = d.saddled;
    this.kid.group.visible = !!look.look; if (look.look) this.kid.dress({ ...look, skin: look.skin ?? 'skin2', hair: look.hair ?? 'brown', top: look.top ?? 'tee', dye: look.dye ?? 'red' });
  }
  dispose() { this.group?.removeFromParent(); this.group?.traverse((m) => m.geometry?.dispose()); }
}

export class Together {
  constructor(game) {
    this.game = game; this.friends = new Map(); this.plan = { rev: 0, gen: 0, phase: 'camp', land: -1, stop: 0 }; this.dones = new Map(); this.started = new Map(); this.solved = new Map();
    this.watch = []; this.me = { doing: 'camp', land: -1, stop: 0, sums: 0 }; this.lastPose = 0; this.lastCheer = 0; this.beat = 0;
  }
  get on() { return !!this.room && !this.room.ended; }
  get code() { return this.room?.roomCode ?? null; }
  get slot() { return this.room?.slot ?? -1; }
  get isHost() { return !!this.room?.isHost; }
  get leading() { return !!this.room?.leading; }
  get locked() { return !!this.room?.locked; }
  /** Everyone in the room, this player first, for the screens: { slot, name, asleep, me, sums, waiting }. */
  get people() {
    const d = this.game.save.data, me = { slot: this.slot, name: d.name ?? '', me: true, sums: this.me.sums, doing: this.me.doing, waiting: this.me.doing === 'wait' };
    return [me, ...[...this.friends.values()].filter((f) => f.name).map((f) => ({ slot: f.slot, name: f.name, asleep: f.asleep, sums: f.state?.sums ?? 0, doing: f.state?.doing, waiting: f.state?.doing === 'wait', old: f.old }))];
  }
  /** The newest island every player has reached: the trip can go to that one and those before it (plan 4.2). */
  get reach() { return Math.min(this.#myReach(), ...[...this.friends.values()].filter((f) => f.name && !f.old).map((f) => f.reach)); }
  #myReach() { return Math.min(LANDS.length - 1, Math.floor(this.game.save.data.done / PER_ISLAND)); }

  // ---- Making, joining and leaving a room
  /** A parent makes a room on this device. Needs the family pass from an invite key. */
  async host() {
    await cloud.load(); if (!cloud.hasPass) throw Object.assign(new Error('needInvite'), { why: 'needInvite' });
    const roomCode = newRoomCode(), seat = b64(random()), hostToken = b64(random());
    await this.#enter({ roomCode, seat, hostToken, server: cloud.server }, true);
    return roomCode;
  }
  /** Joins a friend's room from its code, on the server their link named, or else the one this device uses. */
  async join(text, server = serverAddress()) {
    const roomCode = readRoomCode(text); if (!roomCode) throw Object.assign(new Error('badCode'), { why: 'badCode' });
    const was = this.#kept(); await this.#enter(was?.roomCode === roomCode && (was.server ?? SERVER) === server ? was : { roomCode, seat: b64(random()), server }, false);
  }
  /** The server the room is on, for the link that invites friends. */
  get server() { return this.fixed ?? this.room?.server ?? null; }
  set server(s) { this.fixed = s; }
  /** After a reload: back into the room this tab was in, if there is one. */
  async rejoin() { const was = this.#kept(); if (!was || this.on) return false; try { await this.#enter(was, false, true); return true; } catch { this.#keep(null); return false; } }
  #kept() { try { return JSON.parse(store('sessionStorage')?.getItem(HERE) ?? 'null'); } catch { return null; } }
  #keep(v) { const s = store('sessionStorage'); if (v) s?.setItem(HERE, JSON.stringify(v)); else s?.removeItem(HERE); }
  async #enter({ roomCode, seat, hostToken = null, server = SERVER }, fresh, patient = false) {
    this.leave(true);
    const make = hostToken ? async () => ({ pass: (await cloud.load())?.pass, work: await cloud.work() }) : null;
    const room = new Room({ server: this.fixed ?? server, roomCode, seat, hostToken, make, fresh, Socket: this.Socket, rounds: this.rounds });
    if (patient) room.wasIn = true; this.room = room; this.#wire(room);
    try { await room.connect(); } catch (e) { if (this.room === room) this.room = null; throw e; }
    this.#keep({ roomCode, seat, hostToken, server }); this.hello(); this.game.togetherChanged?.();
  }
  /** Leaves the room. `quiet` when moving on to another room, so nobody is told. */
  leave(quiet = false) {
    const r = this.room; if (!r) return; if (!quiet && !r.ended) r.send({ t: 'bye' }); this.room = null; setTimeout(() => r.leave(), quiet ? 0 : 150);
    for (const f of this.friends.values()) f.dispose(); this.friends.clear(); this.dones.clear(); this.started.clear(); this.solved.clear(); this.plan = { rev: 0, gen: 0, phase: 'camp', land: -1, stop: 0 };
    if (!quiet) { this.#keep(null); this.#wake(); this.game.togetherChanged?.(); }
  }
  #wire(room) {
    room.on('open', () => { this.opened = performance.now(); this.hello(); this.#restate(); this.#say(); this.game.togetherChanged?.(); })
      .on('joined', (slot) => { this.#welcome(slot); this.#friend(slot); this.game.togetherChanged?.(); })
      .on('left', (slot) => { this.#gone(slot); })
      .on('asleep', (slot) => { const f = this.friends.get(slot); if (f) f.asleep = true; this.#advance(); this.game.togetherChanged?.(); })
      .on('awake', (slot) => { const f = this.friends.get(slot); if (f) f.asleep = false; this.#welcome(slot); this.game.togetherChanged?.(); })
      .on('down', () => this.game.togetherChanged?.())
      .on('message', (slot, m) => this.#hear(slot, m))
      .on('closed', (why) => { if (this.room !== room) return; this.room = null; for (const f of this.friends.values()) f.dispose(); this.friends.clear(); this.#keep(null); this.#wake(); this.game.togetherClosed?.(why); });
  }
  /** Someone came (back): everyone says who they are and what they do, and the game that led until now hands over the plan. */
  #welcome(slot) { this.hello(); this.#restate(); const before = this.room.awake.filter((s) => s !== slot)[0]; if (before === this.slot) this.#tell(); }
  #restate() { if (!this.room) return; const { doing, land, stop, sums } = this.me, gen = this.plan.gen; this.room.send({ t: 'state', gen, land, stop, sums: clamp(sums, 0, 10), doing }); if (doing === 'wait' && this.dones.get(`${gen}:${stop}`)?.has(this.slot)) this.room.send({ t: 'done', gen, stop }); }
  #friend(slot) { let f = this.friends.get(slot); if (!f) this.friends.set(slot, (f = new Friend(slot))); return f; }
  #gone(slot) { const f = this.friends.get(slot); if (f) { f.dispose(); this.friends.delete(slot); } this.#advance(); this.game.togetherChanged?.(); }

  // ---- Messages
  hello() {
    const d = this.game.save.data, look = cleanLook(Object.fromEntries(LOOK.map((s) => [s, outfit(d)[s] ?? null])));
    this.room?.send({ t: 'hello', v: VERSION, name: cleanName((d.name ?? '').replace(/[^\p{L}\p{N} ]/gu, '').slice(0, 12)) ?? 'Dragon', look, reach: this.#myReach(), wings: d.done >= PER_ISLAND });
  }
  #hear(slot, raw) {
    const m = check(raw); if (!m || slot === this.slot) return; const f = this.#friend(slot);
    if (m.t === 'hello') { f.dress(m); this.game.togetherChanged?.(); return; }
    if (!f.name) return; // nothing counts before the friend said who it is
    if (m.t === 'state') { f.state = m; if (m.doing === 'stop' || m.doing === 'wait') this.#mark(this.started, m.gen, m.stop, slot); if (m.doing !== 'walk') f.poses = []; this.#advance(); this.game.togetherChanged?.(); }
    else if (m.t === 'pose') { f.poses.push({ at: performance.now(), ...m }); if (f.poses.length > 12) f.poses.shift(); }
    else if (m.t === 'cheer') { const now = performance.now(); if (now - (f.cheered ?? 0) < 900) return; f.cheered = now; this.game.hud.sticker?.(slot, STICKERS[m.k]); this.game.sound.pop?.(2); }
    else if (m.t === 'done') { this.#mark(this.dones, m.gen, m.stop, slot); this.#advance(); }
    else if (m.t === 'plan') this.#follow(slot, m);
    else if (m.t === 'move') { if (slot === 0 && !this.isHost) this.#move(m.code); }
    else if (m.t === 'bye') this.#gone(slot);
    else if (m.t === 'ask') { if (this.plan.phase === 'boss' && slot === this.plan.turn && m.k === this.plan.k) { this.asking = { slot, ...m }; this.game.bossAsked?.(slot, m); } }
    else if (m.t === 'solved') { if (this.plan.phase === 'boss' && this.plan.order.includes(slot)) { this.#mark(this.solved, this.plan.gen, slot, m.k); this.game.bossSolved?.(slot, m); this.#advance(); } }
    else if (m.t === 'askfriend') { if (m.to === this.slot) this.#helpFriend(slot, m); }
    else if (m.t === 'reply') { const w = this.asked; if (w && w.id === m.id && w.slot === slot) w.done(m.pick); }
    else if (m.t === 'thanks') { if (m.to === this.slot && this.helped?.id === m.id && this.helped.slot === slot) { this.helped = null; this.game.friendThanked?.(m.right); } }
  }
  #mark(map, gen, stop, slot) { const k = `${gen}:${stop}`; if (!map.has(k)) map.set(k, new Set()); map.get(k).add(slot); }
  /** What this player is doing, for the dots under the name and for the leader. */
  state(change) {
    Object.assign(this.me, change); const { doing, land, stop, sums } = this.me, gen = this.plan.gen;
    if (doing === 'stop' || doing === 'wait') this.#mark(this.started, gen, stop, this.slot);
    this.room?.send({ t: 'state', gen, land, stop, sums: clamp(sums, 0, 10), doing }); this.#advance(); this.game.togetherChanged?.();
  }
  /** Whether this player already finished that stop of this trip. */
  hasDone(stop) { return !!this.dones.get(`${this.plan.gen}:${stop}`)?.has(this.slot); }
  /** This player finished a stop of the trip. */
  done(stop) { this.#mark(this.dones, this.plan.gen, stop, this.slot); this.room?.send({ t: 'done', gen: this.plan.gen, stop }); this.state({ doing: 'wait', stop }); }
  cheer(k) {
    const now = performance.now(); if (!this.on || !STICKERS[k] || now - this.lastCheer < 1000) return false; this.lastCheer = now;
    this.room.send({ t: 'cheer', k }); this.game.hud.sticker?.(this.slot, STICKERS[k]); return true;
  }
  /** Sends where the dragon is on the path, 5 times a second while it moves (plan 4.7). */
  pose(s, lat, fly) { const now = performance.now(); if (!this.on || now - this.lastPose < 200) return; this.lastPose = now; this.room.send({ t: 'pose', s: Math.round(s * 100) / 100, lat: Math.round(lat * 100) / 100, fly: Math.round(fly * 100) / 100 }); }

  // ---- The leader keeps the plan (plan 4.8)
  /** A game that just came in listens for a moment first, so it takes over the plan instead of sending an old one. */
  #say() { setTimeout(() => { if (this.leading) this.#tell(); }, FRESH); }
  #tell() { this.room?.send({ t: 'plan', ...this.plan }); }
  #set(plan) { this.plan = { ...plan, rev: this.plan.rev + 1 }; this.#tell(); this.#wake(); this.game.togetherChanged?.(); }
  /** The leader picks the island: off everyone goes, and the room locks itself (plan 4.1). */
  go(land) {
    if (!this.leading || land < 0 || land > this.reach) return false;
    this.#set({ gen: this.plan.gen + 1, phase: 'trip', land, stop: 0 }); if (this.isHost) this.room.lock(true); return true;
  }
  /** The leader sends everyone back to the camp. */
  camp() { if (this.leading) this.#set({ gen: this.plan.gen + 1, phase: 'camp', land: -1, stop: 0 }); }
  /** Plans count from the leader, or from anyone in the first moments after joining, when the game hasn't heard one yet; and only when newer. */
  #follow(slot, m) {
    const { t, ...plan } = m, fresh = performance.now() - (this.opened ?? 0) < FRESH; if (plan.rev <= this.plan.rev || (slot !== this.room.leader && !fresh)) return;
    const { rev: _a, ...was } = this.plan, { rev: _b, ...now } = plan, changed = JSON.stringify(was) !== JSON.stringify(now); this.plan = plan; if (changed) { this.#wake(); this.game.togetherChanged?.(); }
  }
  /** Everyone who started the stop and is still awake is done: the leader moves the group on. Nobody waits for a sleeping dragon. */
  #advance() {
    const p = this.plan; if (!this.leading) return; if (p.phase === 'boss') { this.#bossTurn(); return; } if (p.phase !== 'trip') return; const k = `${p.gen}:${p.stop}`, started = this.started.get(k) ?? new Set(), done = this.dones.get(k) ?? new Set();
    const awake = new Set(this.room.awake), waitFor = [...started].filter((s) => awake.has(s));
    if (!done.has(this.slot) || !waitFor.every((s) => done.has(s))) return;
    if (p.stop < PER_ISLAND - 1) { this.#set({ ...p, stop: p.stop + 1 }); queueMicrotask(() => this.#advance()); return; } // the next stop may be done already, by those who came late
    // The last stop is done: everyone waits for the boss, which asks each child 3 questions in turns (plan 4.4).
    const order = [...new Set([...waitFor, this.slot])].sort((a, b) => a - b);
    this.#set({ gen: p.gen, phase: 'boss', land: p.land, stop: p.stop, order, k: 0, of: ASKS * order.length, turn: -1 }); this.#bossTurn();
  }
  /** How many of the boss's questions each player answered: those messages count, not what a game says about itself. */
  #answered(slot) { return [...(this.solved.get(`${this.plan.gen}:${slot}`) ?? [])].length; }
  /** The leader works out whose turn it is: round and round, skipping a sleeping dragon until it wakes. */
  #bossTurn() {
    const p = this.plan; if (!this.leading || p.phase !== 'boss') return;
    // A player who left the room counts as done, so nobody waits for them; a sleeping one gets the turns back on waking.
    const here = new Set(this.room.players), k = p.order.reduce((n, s) => n + (here.has(s) ? Math.min(ASKS, this.#answered(s)) : ASKS), 0), awake = new Set(this.room.awake);
    if (k >= p.of) { if (p.k !== p.of || p.turn !== -1) { this.#set({ ...p, k: p.of, turn: -1 }); clearTimeout(this.ending); this.ending = setTimeout(() => { if (this.leading && this.plan.phase === 'boss' && this.plan.gen === p.gen) this.#set({ gen: p.gen + 1, phase: 'camp', land: -1, stop: 0 }); }, 9000); } return; }
    if (p.turn >= 0 && awake.has(p.turn) && this.#answered(p.turn) < ASKS && k === p.k) return; // still that player's turn
    const from = p.turn >= 0 ? p.order.indexOf(p.turn) + 1 : 0, n = p.order.length;
    let turn = -1; for (let i = 0; i < n; i++) { const s = p.order[(from + i) % n]; if (awake.has(s) && this.#answered(s) < ASKS) { turn = s; break; } }
    if (turn !== p.turn || k !== p.k) this.#set({ ...p, k, turn });
  }
  /** This player's boss question, as it is shown, for the others to watch. */
  bossAsk(k, sum, choices) { this.room?.send({ t: 'ask', k, sum: sumOk(sum) ? sum : '', choices: choicesOk(choices) ? choices : [] }); }
  bossDone(k, answer) { this.#mark(this.solved, this.plan.gen, this.slot, k); this.room?.send({ t: 'solved', k, answer: int(answer, 0, 100000) ? answer : -1 }); this.#advance(); }

  // ---- Ask a friend (plan 4.3)
  /** Friends who can be asked about a sum from island `land`: awake, and there already. Waiting friends first, then those furthest along. */
  helpers(land) {
    return [...this.friends.values()].filter((f) => f.name && !f.old && !f.asleep && f.reach >= land)
      .sort((a, b) => (b.state?.doing === 'wait') - (a.state?.doing === 'wait') || (b.state?.sums ?? 0) - (a.state?.sums ?? 0)).map((f) => f.slot);
  }
  /** Asks one friend after the other until one picks an answer. Resolves to { slot, name, pick } or null when nobody knows. */
  async askFriend(land, sum, choices) {
    if (!this.on || !sumOk(sum) || !sum || !choicesOk(choices) || !choices.length) return null;
    for (const slot of this.helpers(land)) {
      const id = Math.floor(Math.random() * 1e9), pick = await new Promise((done) => {
        const end = (v) => { clearTimeout(timer); if (this.asked?.id === id) this.asked = null; done(v); }, timer = setTimeout(() => end(null), 45000);
        this.asked = { id, slot, done: end }; this.room.send({ t: 'askfriend', id, to: slot, sum, choices });
      });
      if (pick !== null && pick !== undefined && this.on) return { slot, id, name: this.friends.get(slot)?.name ?? '', pick };
    }
    return null;
  }
  /** The stuck friend says whether the pick was right, so a friend who helped gets a small reward. */
  thank(slot, id, right) { this.room?.send({ t: 'thanks', id, to: slot, right }); }
  async #helpFriend(slot, m) {
    const f = this.friends.get(slot); if (!f?.name || this.helping) { this.room.send({ t: 'reply', id: m.id, pick: null }); return; }
    this.helping = true; let pick = null;
    try { pick = (await this.game.friendAsks?.(f.name, m.sum, m.choices)) ?? null; } finally { this.helping = false; }
    if (pick !== null) this.helped = { id: m.id, slot }; this.room?.send({ t: 'reply', id: m.id, pick: m.choices.includes(pick) ? pick : null });
  }
  /** Resolves once `test(plan)` is true. The game's story uses it to wait for friends. */
  until(test) { if (test(this.plan)) return Promise.resolve(this.plan); return new Promise((ok) => this.watch.push({ test, ok })); }
  #wake() { const w = this.watch; this.watch = []; for (const x of w) { if (!this.on || x.test(this.plan)) x.ok(this.plan); else this.watch.push(x); } }

  // ---- The host removes a player, and everyone else moves to a new room (plan 4.12)
  /** Host only. */
  async remove(slot) {
    if (!this.isHost || slot === this.slot || !this.room.kick(slot)) return false;
    const roomCode = newRoomCode(), server = this.room.server; await this.room.send({ t: 'move', code: roomCode }); const plan = this.plan;
    await new Promise((r) => setTimeout(r, 300));
    await this.#enter({ roomCode, seat: b64(random()), hostToken: b64(random()), server }, true); this.plan = { ...plan, rev: plan.rev + 1 }; this.opened = 0; this.#tell(); return true;
  }
  async #move(roomCode) {
    const plan = this.plan, server = this.room?.server ?? SERVER;
    try { await this.#enter({ roomCode, seat: b64(random()), server }, false, true); if (this.plan.rev < plan.rev) this.plan = plan; } catch (e) { this.game.togetherClosed?.(e.why ?? 'gone'); }
  }
  /** Host only: lets someone new in again, or not. */
  open(on = true) { if (this.isHost && this.room.lock(!on)) this.game.togetherChanged?.(); }

  // ---- Friends on screen
  /** Moves the friends' dragons. `at(s, side)` is a place on the path, `near(x, y, z)` one beside the player's dragon. */
  update(dt, T, { show, walking, s: myS, at, near, yaw, wide }) {
    const now = performance.now(); let i = 0; this.beat += dt;
    if (this.beat > 10 && this.leading) { this.beat = 0; this.#tell(); }
    for (const f of this.friends.values()) {
      if (!f.group) continue; const n = i++, scene = this.game.scene;
      if (!show || f.old) { f.group.removeFromParent(); continue; } if (f.group.parent !== scene) scene.add(f.group);
      const st = f.state, d = f.dragon, g = d.group; let p, fly = 0, speed = 0, face = yaw;
      const moving = st?.doing === 'walk' && f.poses.length && walking !== undefined;
      if (moving) {
        // Played back a little late, gliding between the last two moves.
        const t = now - BEHIND, ps = f.poses; let a = ps[0], b = ps[0]; for (let k = 0; k < ps.length; k++) { if (ps[k].at <= t) a = ps[k]; if (ps[k].at >= t) { b = ps[k]; break; } b = ps[k]; }
        const u = b.at > a.at ? clamp((t - a.at) / (b.at - a.at), 0, 1) : 1, s = lerp(a.s, b.s, u); speed = Math.abs(b.s - a.s) / Math.max(0.05, (b.at - a.at) / 1000); fly = lerp(a.fly, b.fly, u);
        f.s = f.s === null ? s : damp(f.s, s, 10, dt); f.lat = damp(f.lat, LANES[n % LANES.length], 3, dt); p = at(f.s, f.lat); face = p.yaw;
      } else if (this.plan.phase === 'trip' && st?.land === this.plan.land && (st.doing === 'stop' || st.doing === 'wait') && st.stop !== this.me.stop) {
        f.s = STOPS_AT[st.stop] - 3; p = at(f.s, LANES[n % LANES.length]); face = p.yaw; // at another stop of the same island
      } else { const spots = SPOTS[wide ? 'wide' : 'tall'], [x, z] = spots[n % spots.length]; p = near(x, 0, z); f.s = myS; face = yaw + Math.PI * 0.85 + (x < 0 ? 0.35 : -0.35); }
      g.position.set(p.x, 2.32 + fly * 1.1, p.z); g.rotation.set(0, face, 0); d.flying = fly * 0.6; d.wantSleep = f.asleep ? 1 : 0; d.update(dt, T, { speed: speed * (1 - fly), turn: 0 });
      if (f.kid.group.visible) {
        g.updateMatrixWorld(true); const seat = { p: d.seat.getWorldPosition(new THREE.Vector3()), q: d.seat.getWorldQuaternion(new THREE.Quaternion()) };
        const c = Math.cos(face), sn = Math.sin(face), ground = spot(new THREE.Vector3(p.x + 2.1 * c, 2.32, p.z - 2.1 * sn), face);
        f.kid.update(dt, T, { speed: speed * (1 - fly), ground, seat, riding: d.saddled && (fly > 0.05 || speed > 3) });
      }
    }
  }
  /** Screen points over each dragon's head, for the name tags: [{ slot, x, y }]. */
  tags(camera, w, h, mine) {
    const v = new THREE.Vector3(), out = [];
    const put = (slot, g, tall) => { v.copy(g.position); v.y += tall; v.project(camera); if (v.z < 1 && Math.abs(v.x) < 1.2 && Math.abs(v.y) < 1.2) out.push({ slot, x: (v.x + 1) * w / 2, y: (1 - v.y) * h / 2 }); };
    if (mine) put(this.slot, mine.group, 4.4 * mine.size + (mine.tall ?? 0));
    for (const f of this.friends.values()) if (f.group?.parent && f.name) put(f.slot, f.dragon.group, 4.4 * f.dragon.size + (f.dragon.tall ?? 0));
    return out;
  }
}

export { PLAYERS };

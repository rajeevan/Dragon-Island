// A room for playing together (docs/server-plan.md, sections 4.9, 4.11 and 5.2). The server only passes frames on:
// every message is locked here with the room key, which comes from the room code and never leaves the games.
// This file knows nothing about the game. src/together.js says what the messages mean.
import { b64, code, groups, random, readCode, sha256, unb64 } from './vault.js';

export const ROOM_LENGTH = 12;
export const PLAYERS = 4;
const enc = new TextEncoder(), dec = new TextDecoder();
const subtle = () => globalThis.crypto.subtle;

/** A new room code, 12 characters (60 bits). */
export const newRoomCode = () => code(ROOM_LENGTH);
/** Reads a room code as typed or from a link; null when it can't be one. */
export const readRoomCode = (text) => readCode(text, ROOM_LENGTH);
export const showRoomCode = (c) => groups(c);

/** The room id the server sees and the key that locks the messages, both from one slow step (plan 4.9). */
export async function roomKeys(roomCode, rounds = 100_000) {
  const base = await subtle().importKey('raw', enc.encode(roomCode), 'PBKDF2', false, ['deriveBits']);
  const stretched = await subtle().deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode('dragon-island/room/v1'), iterations: rounds }, base, 256);
  const hkdf = await subtle().importKey('raw', stretched, 'HKDF', false, ['deriveKey', 'deriveBits']), info = (s) => ({ name: 'HKDF', hash: 'SHA-256', salt: new Uint8Array(0), info: enc.encode(s) });
  const id = new Uint8Array(await subtle().deriveBits(info('id'), hkdf, 128));
  const key = await subtle().deriveKey(info('key'), hkdf, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  return { id, name: b64(id), key };
}

/** Padded sizes, so the size of a message doesn't tell what kind it is (plan 4.11). Two bytes say how long the text is. */
const SIZES = [64, 256, 1024];
export const LONGEST_MESSAGE = SIZES.at(-1) - 2;
export function pad(bytes) {
  const size = SIZES.find((s) => s >= bytes.length + 2); if (!size) throw new Error('too long');
  const out = new Uint8Array(size); out[0] = bytes.length >> 8; out[1] = bytes.length & 255; out.set(bytes, 2); return out;
}
export function unpad(bytes) { const n = (bytes[0] << 8) | bytes[1]; if (n + 2 > bytes.length) throw new Error('bad'); return bytes.slice(2, 2 + n); }

/** nonce ‖ AES-GCM(pad(JSON)), with the room id as AAD. */
export async function seal(keys, message) {
  const nonce = random(12), shut = await subtle().encrypt({ name: 'AES-GCM', iv: nonce, additionalData: keys.id }, keys.key, pad(enc.encode(JSON.stringify(message))));
  const out = new Uint8Array(12 + shut.byteLength); out.set(nonce); out.set(new Uint8Array(shut), 12); return out;
}
/** The message, or null when it wasn't locked with this room's key or isn't a message at all. */
export async function unseal(keys, bytes) {
  try {
    const b = new Uint8Array(bytes); if (b.length < 12 + 16 + SIZES[0]) return null;
    const open = new Uint8Array(await subtle().decrypt({ name: 'AES-GCM', iv: b.slice(0, 12), additionalData: keys.id }, keys.key, b.slice(12)));
    const m = JSON.parse(dec.decode(unpad(open)));
    return m && typeof m === 'object' && !Array.isArray(m) && typeof m.t === 'string' && typeof m.s === 'string' && m.s.length <= 24 && Number.isSafeInteger(m.n) ? m : null;
  } catch { return null; }
}

/** Why a room closed, as the server says it (server/README.md). */
export const CLOSED = { 1: 'full', 2: 'locked', 3: 'removed', 4: 'ended', 5: 'gone', 6: 'refused', 7: 'fast', 8: 'busy' };
const bits = (n) => [0, 1, 2, 3].filter((i) => n & (1 << i));
/** Frames a second this game sends at most; the server allows 20. Moves are dropped first. */
const BUDGET = 12;

/**
 * One connection to a room. Events, with `on(type, fn)`: `open` (welcome), `joined`/`left`/`asleep`/`awake` (slot),
 * `message` (slot, message), `down` (trying again), `closed` (reason). It joins again by itself after a drop-out.
 */
export class Room {
  /**
   * `seat` is this player's seat token (base64url, 32 bytes), kept so a reload gets the same seat. A host also gives
   * `hostToken` and `make: async () => ({ pass, work })` for making the room; `fresh` when it doesn't exist yet.
   */
  constructor({ server, roomCode, seat, hostToken = null, make = null, fresh = false, Socket = globalThis.WebSocket, rounds }) {
    Object.assign(this, { server, roomCode, seat, hostToken, make, Socket, rounds }); this.creating = fresh && !!make;
    this.handlers = {}; this.slot = -1; this.here = 0; this.asleep = 0; this.locked = false; this.ended = false; this.tries = 0;
    this.sender = b64(random(9)); this.count = 0; this.seen = new Map(); this.sent = []; this.waiting = [];
  }
  on(type, fn) { (this.handlers[type] ??= []).push(fn); return this; }
  #emit(type, ...args) { for (const fn of this.handlers[type] ?? []) { try { fn(...args); } catch (e) { console.error(e); } } }
  get isHost() { return !!this.hostToken; }
  /** Slots with a player who is connected now, this game included. */
  get awake() { return bits(this.here & ~this.asleep); }
  get players() { return bits(this.here); }
  /** The game that keeps everyone in step: the lowest slot that is awake (plan 4.8). All games agree without talking. */
  get leader() { return this.awake[0] ?? -1; }
  get leading() { return this.slot >= 0 && this.leader === this.slot; }

  /** Connects, makes the room first when this is the host. Resolves when the server welcomed this player. */
  async connect() {
    this.keys ??= await roomKeys(this.roomCode, this.rounds);
    return new Promise((ok, no) => { this.firstOk = ok; this.firstNo = no; this.#open(); });
  }
  async #open() {
    if (this.ended) return;
    let ws; try { ws = new this.Socket(`${this.server.replace(/^http/, 'ws')}/v1/room/${this.keys.name}`); } catch { this.#lost(); return; }
    ws.binaryType = 'arraybuffer'; this.ws = ws; let welcomed = false;
    ws.onopen = async () => {
      const seat = unb64(this.seat);
      let frame = new Uint8Array([1, ...seat]);
      if (this.creating && this.make) {
        try { const { pass, work } = await this.make(); frame = new Uint8Array([1, ...seat, ...(await sha256(unb64(this.hostToken))), ...unb64(pass), ...enc.encode(work)]); } catch (e) { this.#stop('offline'); return; }
      }
      if (ws.readyState === 1) ws.send(frame);
    };
    ws.onmessage = async (e) => {
      if (this.ws !== ws) return; // an older connection of this same game
      const b = new Uint8Array(e.data); if (!b.length) return;
      if (b[0] === 0x81) { welcomed = true; this.tries = 0; this.creating = false; [, this.slot, this.here, this.asleep] = b; this.locked = b[4] === 1; this.#emit('open', this.slot); this.firstOk?.(this); this.firstOk = this.firstNo = null; this.#flush(); return; }
      if (b[0] === 0x82) { const m = await unseal(this.keys, b.slice(2)); if (m && this.#fresh(b[1], m)) this.#emit('message', b[1], m); return; }
      const slot = b[1], bit = 1 << slot;
      if (b[0] === 0x83) { this.here |= bit; this.asleep &= ~bit; this.seen.delete(slot); this.#emit('joined', slot); }
      else if (b[0] === 0x84) { this.here &= ~bit; this.asleep &= ~bit; this.seen.delete(slot); this.#emit('left', slot); }
      else if (b[0] === 0x86) { this.asleep |= bit; this.#emit('asleep', slot); }
      else if (b[0] === 0x87) { this.asleep &= ~bit; this.#emit('awake', slot); }
      else if (b[0] === 0x85) {
        const why = CLOSED[b[1]] ?? 'refused';
        // The room is gone after a server restart: the host makes it again with the same code, the others try again soon.
        if (why === 'gone' && this.isHost && this.make && !this.creating) { this.creating = true; ws.onclose = null; ws.close(); this.#open(); return; }
        if (why === 'gone' && !welcomed && this.tries < 6 && this.wasIn) { ws.onclose = null; ws.close(); this.#lost(); return; }
        this.#stop(why);
      }
    };
    ws.onclose = () => { if (this.ws === ws) this.#lost(); };
    ws.onerror = () => {};
  }
  /** A drop-out: try again, sooner at first. The server keeps the seat for 2 minutes. */
  #lost() {
    if (this.ended) return; this.wasIn ||= this.slot >= 0; this.ws = null;
    if (!this.wasIn && this.tries >= 2) { this.#stop('offline'); return; }
    const wait = Math.min(15, 2 ** this.tries++) * 1000; this.#emit('down', wait); setTimeout(() => this.#open(), wait);
  }
  #stop(why) { if (this.ended) return; this.ended = true; const ws = this.ws; this.ws = null; try { ws?.close(); } catch { /* gone already */ } this.firstNo?.(Object.assign(new Error(why), { why })); this.firstOk = this.firstNo = null; this.#emit('closed', why); }
  /** Drops a message that came before, or again (plan 4.11). A new sender id on a slot starts a new count. */
  #fresh(slot, m) { const last = this.seen.get(slot); if (last && last.s === m.s && m.n <= last.n) return false; this.seen.set(slot, { s: m.s, n: m.n }); return true; }

  /** Sends a message to everyone else in the room. Moves (`pose`) are dropped when the game sends too much. */
  send(message) {
    if (this.ended) return Promise.resolve(false); const now = Date.now(); this.sent = this.sent.filter((t) => now - t < 1000);
    if (this.sent.length >= BUDGET || !this.ws || this.ws.readyState !== 1) { if (message.t !== 'pose') this.#later(message); return Promise.resolve(false); }
    this.sent.push(now);
    // Locking takes a moment, so messages go out one after the other: otherwise a later one could overtake and the friends would drop the earlier one as old.
    this.line = (this.line ?? Promise.resolve()).then(async () => {
      const m = { ...message, s: this.sender, n: ++this.count }, frame = await seal(this.keys, m);
      if (!this.ws || this.ws.readyState !== 1) { this.#later(message); return false; }
      this.ws.send(new Uint8Array([2, ...frame])); return true;
    }).catch(() => false);
    return this.line;
  }
  #later(message) { this.waiting = [...this.waiting.filter((x) => !(x.t === message.t && x.t !== 'done' && x.t !== 'cheer')), message].slice(-16); clearTimeout(this.flushing); this.flushing = setTimeout(() => this.#flush(), 300); }
  #flush() { const w = this.waiting; this.waiting = []; for (const m of w) this.send(m); }
  #host(op, extra = []) { if (!this.hostToken || !this.ws || this.ws.readyState !== 1) return false; this.ws.send(new Uint8Array([op, ...unb64(this.hostToken), ...extra])); return true; }
  /** Host only: removes the player in `slot`. */
  kick(slot) { return this.#host(3, [slot]); }
  /** Host only: nobody new can come in, or they can again. */
  lock(on = true) { if (this.#host(on ? 4 : 5)) { this.locked = on; return true; } return false; }
  /** Leaves on purpose. */
  leave() { this.#stop('left'); }
}

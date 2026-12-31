// Moves a player to another device as one piece of text, in a file or pasted: DRAGON1:<check>:<everything, as base64>.
// Reading trusts nothing: a damaged text is refused, and only fields the game knows, with values it expects, come through.
import { HELP_WAIT, HELP_WAITS, LIMITS } from './energy.js';
import { LESSONS } from './lessons.js';
import { OPS } from './measures.js';
import { ROUTE, upgrade } from './route.js';
import { ITEM, SLOTS } from './wardrobe.js';

const MARK = 'DRAGON';
const check = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return (h >>> 0).toString(36); };
export function pack(data) {
  const bytes = new TextEncoder().encode(JSON.stringify(data)); let s = '';
  for (let i = 0; i < bytes.length; i += 8192) s += String.fromCharCode(...bytes.subarray(i, i + 8192));
  const body = btoa(s); return `${MARK}1:${check(body)}:${body}`;
}

const num = (v, max = 1e15, min = 0) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : 0);
const int = (v, max, min) => Math.trunc(num(v, max, min));
const text = (v, max) => (typeof v === 'string' ? v.slice(0, max) : null);
const isMap = (v) => typeof v === 'object' && v !== null && !Array.isArray(v);
/** Keeps the entries whose name fits `key` and whose value survives `value`. */
const map = (v, key, value) => Object.fromEntries((isMap(v) ? Object.entries(v) : []).filter(([k]) => key.test(k)).map(([k, x]) => [k, value(x, k)]).filter(([, x]) => x !== null));
const fields = (v, names) => (isMap(v) ? Object.fromEntries(names.map((n) => [n, num(v[n])])) : null);
const DAY = /^\d{4}-\d\d-\d\d$/, SUM = new RegExp(`^\\d{1,3}[${OPS.filter((o) => o !== '-').join('')}-]\\d{1,3}$`), LAND = /^\d{1,2}$/, SKILL = /^[a-z]{1,5}\d{0,3}[+-]?$/, COUNT = /^\d{1,4}$/;
const stops = (v) => map(v, COUNT, (x, k) => (+k < LESSONS.length ? int(x, 99) : null));

function clean(p) {
  const known = (id, slot) => typeof id === 'string' && Object.hasOwn(ITEM, id) && (!slot || ITEM[id].slot === slot), done = int(p.done, LESSONS.length), hearts = int(p.hearts, 1e6), e = p.earned;
  return {
    version: 1, route: int(p.route, ROUTE, 1) || 1, id: /^[\w-]{4,60}$/.test(p.id) ? p.id : null, updated: num(p.updated), hearts, done, spent: int(p.spent, hearts), player: text(p.player, 12), name: text(p.name, 12) || (done ? 'Pip' : null), color: known(p.color, 'color') ? p.color : done ? 'ember' : null,
    lang: ['en', 'nl', 'de'].includes(p.lang) ? p.lang : null, muted: p.muted === true, openAll: p.openAll === true, reviewPays: p.reviewPays !== false, lineNumbers: p.lineNumbers !== false, hideAnswers: p.hideAnswers === true, helpWait: HELP_WAITS.includes(p.helpWait) ? p.helpWait : HELP_WAIT, limit: LIMITS.includes(p.limit) ? p.limit : 0, play: { sec: num(p.play?.sec), last: num(p.play?.last) },
    rest: isMap(p.rest) && DAY.test(p.rest.day) ? { day: p.rest.day, at: int(p.rest.at, LESSONS.length), pieces: int(p.rest.pieces, 7), gift: p.rest.gift === true } : null, bow: int(p.bow, 1e4),
    boss: map(p.boss, LAND, (x) => (DAY.test(x) ? x : null)), quests: map(p.quests, LAND, (x) => (isMap(x) && DAY.test(x.day) ? { s: int(x.s, 9999, 1), day: x.day, ...(x.was ? { was: int(x.was, 9999, 1) } : {}) } : null)), week: DAY.test(p.week) ? p.week : null, monsters: map(p.monsters, LAND, (x) => (x === true ? true : null)),
    ...(isMap(p.shapes) ? { shapes: { runs: int(p.shapes.runs, 1e6) } } : {}), ...(isMap(p.challenge) ? { challenge: { best: map(p.challenge.best, LAND, (x) => int(x, 5)), ...(p.challenge.crown !== undefined ? { crown: int(p.challenge.crown, 8) } : {}), ...(p.challenge.seen ? { seen: true } : {}) } } : {}),
    owned: [...new Set(Array.isArray(p.owned) ? p.owned.filter((id) => known(id)) : [])],
    wears: map(p.wears, /^\w+$/, (id, slot) => (SLOTS[slot] && known(id, slot) ? id : null)), off: Object.keys(SLOTS).filter((s) => SLOTS[s].none && p.wears?.[s] === null),
    earned: isMap(e) ? { stops: stops(e.stops), path: map(e.path, COUNT, (x) => int(x, 2 ** 31 - 1, -1)), review: isMap(e.review) && DAY.test(e.review.day) ? { day: e.review.day, n: int(e.review.n, 99), bonus: e.review.bonus === true } : null, ...(isMap(e.extra) ? { extra: map(e.extra, /^([bqc]\d{1,2}|shapes|crown)$/, () => 1) } : {}) } : null,
    learn: { facts: map(p.learn?.facts, SUM, (f) => (isMap(f) ? { box: int(f.box, 9), due: num(f.due), n: int(f.n), miss: int(f.miss), ...(f.slow ? { slow: 1 } : {}) } : null)), levels: map(p.learn?.levels, SKILL, (x) => num(x, 1)) },
    history: {
      days: map(p.history?.days, DAY, (d) => (isMap(d) ? { sec: num(d.sec), skills: map(d.skills, SKILL, (s) => fields(s, ['n', 'right', 'timed', 'ms', 'slow'])) } : null)),
      misses: map(p.history?.misses, SUM, (m) => (isMap(m) && OPS.includes(m.op) ? { op: m.op, a: int(m.a, 999), b: int(m.b, 999), n: int(m.n), given: map(m.given, COUNT, (x) => int(x)), ...(DAY.test(m.last) ? { last: m.last } : {}) } : null)),
      slows: map(p.history?.slows, SUM, (m) => (isMap(m) && OPS.includes(m.op) ? { op: m.op, a: int(m.a, 999), b: int(m.b, 999), n: int(m.n), sec: int(m.sec, 9999), ...(DAY.test(m.last) ? { last: m.last } : {}) } : null)),
      rests: (Array.isArray(p.history?.rests) ? p.history.rests : []).filter((r) => isMap(r) && DAY.test(r.day)).slice(-20).map((r) => ({ day: r.day, min: int(r.min, 999), why: (Array.isArray(r.why) ? r.why : []).filter((w) => ['slower', 'wrong', 'hasty', 'help', 'time'].includes(w)), took: r.took === true })),
      memory: map(p.history?.memory, COUNT, (m) => fields(m, ['kept', 'asked'])),
    },
  };
}
/** Resolves a text to { player } or { error: 'bad' | 'newer' }. Nothing is changed here. */
export function unpack(input) {
  const s = String(input).replace(/\s+/g, ''), m = /DRAGON(\d+):([a-z0-9]+):([A-Za-z0-9+/=]+)/.exec(s); if (!m) return { error: 'bad' };
  if (m[1] !== '1') return { error: 'newer' }; if (check(m[3]) !== m[2]) return { error: 'bad' };
  try {
    const p = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(Uint8Array.from(atob(m[3]), (c) => c.charCodeAt(0)))); if (!isMap(p)) return { error: 'bad' };
    if (p.version > 1) return { error: 'newer' }; if (p.version !== 1) return { error: 'bad' };
    const { off, ...player } = clean(p); for (const slot of off) player.wears[slot] = null; return { player: upgrade(player) };
  } catch { return { error: 'bad' }; }
}

// The diary behind the parents' report: what was answered each day, which mistakes were made, and what was remembered.
// Plain JSON, small enough to keep for years, and without any wording.
import { ASKS, answerOf } from './measures.js';
const KEEP_DAYS = 400;
const pad = (n) => String(n).padStart(2, '0');
export const dayKey = (ms) => { const d = new Date(ms); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
const noon = (key) => { const [y, m, d] = key.split('-').map(Number); return new Date(y, m - 1, d, 12).getTime(); };
const DAY = 864e5;

/** Why a wrong answer was probably given. */
export function pattern(op, a, b, given) {
  if (op === 't' || ASKS[op]?.which || ASKS[op]?.pick) return 'other';
  const answer = answerOf(op, a, b), off = Math.abs(given - answer); op = ASKS[op]?.base ?? op;
  if ((op === '+' && given === Math.abs(a - b)) || (op === '-' && given === a + b)) return 'sign';
  if (op === 'x' && given === a + b) return 'plus';
  if (op === 'x' && (off === a || off === b)) return 'row';
  if (ASKS[op]) return off === 1 ? 'one' : off === 10 ? 'tens' : 'other';
  if (op !== 'x' && off === 10) return (op === '+' ? (a % 10) + (b % 10) >= 10 : a % 10 < b % 10) ? 'carry' : 'tens';
  if (off === 1) return 'one';
  if (answer > 9 && given > 9 && String(given) === [...String(answer)].reverse().join('')) return 'swap';
  return 'other';
}

export class History {
  constructor(data = {}, now = () => Date.now()) { this.data = data; this.now = now; data.days ??= {}; data.misses ??= {}; data.memory ??= {}; data.slows ??= {}; data.rests ??= []; }
  #today() {
    const k = dayKey(this.now()), days = this.data.days;
    if (!days[k]) { days[k] = { sec: 0, skills: {} }; const all = Object.keys(days).sort(); while (all.length > KEEP_DAYS) delete days[all.shift()]; }
    return days[k];
  }
  played(sec) { const d = this.#today(); d.sec = Math.round((d.sec + sec) * 10) / 10; }
  /** `slow` is a right answer that took long. `given` lists the wrong answers. `waited` is how many days this sum had been left alone, or 0. */
  answer(q, { tries, helped, ms, given = [], waited = 0, slow = false, friend = false }) {
    if (friend) this.data.friends = (this.data.friends ?? 0) + 1; // sums solved with a friend's help while playing together
    const s = (this.#today().skills[q.skill] ??= { n: 0, right: 0, timed: 0, ms: 0, slow: 0 }), alone = tries === 1; // n: solved; right: at the first try
    s.n++; if (alone) s.right++;
    if (alone && !helped) { s.timed++; s.ms += Math.round(Math.min(ms, 60000)); }
    // A sum leaves the slow list again once it goes smoothly.
    if (slow) { s.slow = (s.slow ?? 0) + 1; const m = (this.data.slows[q.key] ??= { op: q.op, a: q.a, b: q.b, n: 0 }); m.n++; m.sec = Math.round(ms / 1000); m.last = dayKey(this.now()); } else if (alone && !helped) delete this.data.slows[q.key];
    if (tries > 1) { const m = (this.data.misses[q.key] ??= { op: q.op, a: q.a, b: q.b, n: 0, given: {} }); m.n++; m.last = dayKey(this.now()); for (const g of given) m.given[g] = (m.given[g] ?? 0) + 1; }
    if (waited) { const m = (this.data.memory[waited] ??= { kept: 0, asked: 0 }); m.asked++; if (alone) m.kept++; }
  }

  /** The dragon got sleepy after `sec` seconds, and why. `took` is whether the child took the break. */
  rest(sec, why, took) { this.data.rests = [...this.data.rests, { day: dayKey(this.now()), min: Math.max(1, Math.round(sec / 60)), why, took }].slice(-20); }
  /** The usual time in milliseconds for this kind of sum, from the last days this child played, without today. Null when there is too little to go by. */
  pace(skill) { let n = 0, ms = 0; const today = dayKey(this.now()); for (const k of Object.keys(this.data.days).filter((k) => k < today).sort().reverse()) { const s = this.data.days[k].skills[skill]; if (s) { n += s.timed; ms += s.ms; } if (n >= 30) break; } return n >= 6 ? ms / n : null; }

  // ---- What the report reads
  overview() {
    const days = Object.entries(this.data.days).filter(([, d]) => d.sec > 20 || Object.keys(d.skills).length), sum = (f) => days.reduce((x, [, d]) => x + f(d), 0);
    const each = (d, f) => Object.values(d.skills).reduce((x, s) => x + (s[f] ?? 0), 0), n = sum((d) => each(d, 'n'));
    const last = days.map(([k]) => k).sort().at(-1), from = dayKey(this.now() - 6 * DAY);
    return { days: days.length, week: days.filter(([k]) => k >= from).length, minutes: days.length ? Math.max(1, Math.round(sum((d) => d.sec) / 60 / days.length)) : 0, solved: n, right: n ? sum((d) => each(d, 'right')) / n : null, slow: n ? sum((d) => each(d, 'slow')) / n : null, idle: last ? Math.round((noon(dayKey(this.now())) - noon(last)) / DAY) : null };
  }
  /** Accuracy and speed over time, for one skill or all. Days at first, weeks once there is more than two weeks to show. */
  trend(skill = null, most = 10) {
    const keys = Object.keys(this.data.days).sort(); if (!keys.length) return { weekly: false, points: [] };
    const weekly = this.now() - noon(keys[0]) > 14 * DAY, groups = new Map();
    for (const k of keys) {
      const t = noon(k), start = weekly ? dayKey(t - ((new Date(t).getDay() + 6) % 7) * DAY) : k, g = groups.get(start) ?? { from: start, n: 0, right: 0, timed: 0, ms: 0, slow: 0 };
      for (const [id, s] of Object.entries(this.data.days[k].skills)) if (!skill || id === skill) for (const f of ['n', 'right', 'timed', 'ms', 'slow']) g[f] += s[f] ?? 0;
      groups.set(start, g);
    }
    const points = [...groups.values()].filter((g) => g.n).slice(-most).map((g) => ({ from: g.from, n: g.n, slow: g.slow, right: (g.right / g.n) * 100, sec: g.timed ? g.ms / g.timed / 1000 : null }));
    return { weekly, points };
  }
  skills() { return [...new Set(Object.values(this.data.days).flatMap((d) => Object.keys(d.skills)))]; }
  /** Sums that were right, but took long the last time. */
  slowest(most = 6) { return Object.values(this.data.slows).sort((x, y) => y.n - x.n || y.sec - x.sec).slice(0, most); }
  mistakes(most = 6) {
    return Object.values(this.data.misses).sort((x, y) => y.n - x.n || (y.last > x.last ? 1 : -1)).slice(0, most)
      .map((m) => ({ ...m, given: Object.entries(m.given).sort((x, y) => y[1] - x[1]).slice(0, 2).map(([g]) => +g) }));
  }
  patterns() {
    const c = {}; for (const m of Object.values(this.data.misses)) for (const [g, n] of Object.entries(m.given)) { const p = pattern(m.op, m.a, m.b, +g); c[p] = (c[p] ?? 0) + n; }
    return Object.entries(c).sort((x, y) => y[1] - x[1]).map(([id, n]) => ({ id, n }));
  }
  memory(waits) { return waits.map((w) => ({ days: w, kept: 0, asked: 0, ...this.data.memory[w] })); }
}

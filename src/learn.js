// The learning engine: which sum comes next, how much help it gets, and when it returns.
// It knows nothing about dragons, so any story can sit on top of it.
import { CLOCK_SKILLS, clockChoices } from './clock.js';
import { ASKS, MEASURE_SKILLS, TALES, answerOf, pictureChoices, pictured } from './measures.js';
const DAY = 864e5;
/** Days until a sum returns, by how often it was remembered. */
export const RETURN_AFTER = [0, 1, 3, 7, 14, 30];
export const SOLID = 3; // remembered on three separate days or more
/** Milliseconds for a quick answer, without and with all the objects to count. Twice as long is slow; past AWAY times that, the child was probably doing something else. */
const QUICK = 7000, COUNTING = 9000, AWAY = 6;

const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
const pairs = (as, bs, ok) => as.flatMap((a) => bs.filter((b) => ok(a, b)).map((b) => [a, b]));

/** Sums up to 100 are far too many to repeat, so each skill keeps a fixed, even selection that does come back. */
const some = (facts, n) => { const all = facts.map((f) => [((f[0] * 73 + f[1] * 151) * 2654435761 % 4294967296), f]).sort((x, y) => x[0] - y[0]); return all.slice(0, n).map(([, f]) => f); };
const tens = range(1, 10).map((n) => n * 10), two = range(21, 99).filter((n) => n % 10), ones = range(2, 9);
const crosses = (op, a, b) => (op === '+' ? (a % 10) + (b % 10) >= 10 : a % 10 < b % 10);
/** Below the next ten first, then across it. */
const across = (op) => (a, b) => (crosses(op, a, b) ? 0.55 : 0.05) + (a + b) / 450;
const table = (n) => ({ id: `x${n}`, op: 'x', facts: range(1, 10).map((a) => [a, n]), hard: (a) => (a === 10 ? 0.35 : a === 5 ? 0.4 : (a - 1) / 9) });

/** The learning path, in order. `hard` runs from 0 (easy) to 1. */
export const SKILLS = [
  { id: 'add10', op: '+', facts: pairs(range(1, 9), range(1, 9), (a, b) => a + b <= 10), hard: (a, b) => (a + b - 2) / 8 },
  { id: 'sub10', op: '-', facts: pairs(range(2, 10), range(1, 9), (a, b) => a - b >= 1), hard: (a, b) => (a - 2) / 16 + Math.min(b, a - b) / 10 },
  { id: 'add20', op: '+', facts: pairs(range(2, 10), range(2, 10), (a, b) => a + b > 10), hard: (a, b) => (a === 10 || b === 10 ? 0 : a === b ? 0.25 : 0.2 + (Math.min(a, b) - 2) / 8) },
  { id: 'sub20', op: '-', facts: pairs(range(11, 20), range(2, 10), (a, b) => a - b <= 10 && a - b >= 1), hard: (a, b) => (b === 10 || a - b === 10 ? 0 : 0.25 + Math.min(b, a - b) / 12) },
  { id: 'tens+', op: '+', slow: 1.4, facts: [...pairs(tens, tens, (a, b) => a + b > 20 && a + b <= 100), ...some(pairs(two, tens, (a, b) => a + b < 100), 16)], hard: (a, b) => (a % 10 ? 0.6 : 0) + (a + b) / 300 },
  { id: 'tens-', op: '-', slow: 1.4, facts: [...pairs(tens, tens, (a, b) => a > 20 && a > b), ...some(pairs(two, tens, (a, b) => a > b), 16)], hard: (a, b) => (a % 10 ? 0.6 : 0) + (a + b) / 450 },
  { id: 'add100', op: '+', slow: 1.7, facts: some(pairs(two, ones, (a, b) => a + b <= 100), 40), hard: across('+') },
  { id: 'sub100', op: '-', slow: 1.7, facts: some(pairs(two, ones, () => true), 40), hard: across('-') },
  { id: 'both+', op: '+', slow: 3, facts: some(pairs(range(12, 88), range(12, 88), (a, b) => a % 10 && b % 10 && a + b <= 100), 40), hard: across('+') },
  { id: 'both-', op: '-', slow: 3, facts: some(pairs(two, range(12, 88), (a, b) => b % 10 && a - b >= 3), 40), hard: across('-') },
  ...[2, 10, 5, 3, 4, 6, 9, 7, 8].map(table),
  ...CLOCK_SKILLS,
  ...MEASURE_SKILLS,
].map((s) => ({ kind: s.op === 'x' ? 'table' : s.op === 't' ? 'clock' : 'sum', ...s }));
const hung = (op) => op === 't' || pictured(op);
const byId = new Map(SKILLS.map((s) => [s.id, s]));
export const key = (op, a, b) => `${a}${op}${b}`;
const skillOf = new Map(SKILLS.flatMap((s) => s.facts.map(([a, b]) => [key(s.op, a, b), s])));
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));

export class Learner {
  /** `data` is plain JSON that the caller saves. */
  constructor(data = {}, { now = () => Date.now(), random = Math.random } = {}) {
    this.data = data; this.now = now; this.random = random;
    data.facts ??= {}; data.levels ??= {};
    this.shut = new Set(); // kinds of sums that may not come back as reminders yet: 'table', 'clock', 'money', 'length', 'weight', 'story'
    this.begin();
  }
  /** Forgets the short-term queue, keeps everything learned. With a lesson, a stop of `sums` questions starts; `earlier` are the skills from before. */
  begin(lesson = null, sums = 8, earlier = []) {
    this.asked = 0; this.recent = []; this.retry = []; this.streak = 0; this.misses = 0; this.slows = 0; this.form = 'answer'; this.force = false; this.earlier = earlier; this.sums = sums; this.course = null; if (!lesson) return;
    const { skill, from = 0, upto = 9 } = lesson; this.course = [skill].flat().flatMap((id) => { const x = byId.get(id); return x.facts.map(([a, b]) => ({ k: key(x.op, a, b), h: x.hard(a, b) })); }).filter(({ h }) => h >= from && h <= upto).sort((x, y) => x.h - y.h);
  }
  level(id) { return this.data.levels[id] ?? 0; }
  /** Whether sums of this skill were asked before, of the kind that `test` picks. */
  met(id, test) { const s = byId.get(id); return s.facts.some(([a, b]) => this.data.facts[key(s.op, a, b)] && test(a, b)); }
  record(k) { return this.data.facts[k]; }

  /** Sums learned earlier that are ready to be remembered again, most overdue first. */
  due(except = []) {
    const now = this.now();
    return Object.entries(this.data.facts)
      .filter(([k, f]) => f.box > 0 && f.due <= now && this.#may(k) && !except.includes(skillOf.get(k).id))
      .sort((a, b) => a[1].due - b[1].due).map(([k]) => k);
  }
  /** `skills` is one skill, or a few to mix. During a stop, sums come from its lesson. */
  next(skills) {
    const ids = [skills].flat();
    this.asked++;
    // What went wrong returns before the stop ends.
    const again = this.retry.findIndex((r) => r.at <= this.asked || (this.course && this.asked > this.sums && r.key !== this.recent.at(-1)));
    if (again >= 0) return this.#question(this.retry.splice(again, 1)[0].key, 'again');
    if (this.asked % 4 === 0) {
      // Clock stops only look back at clocks. A stop without pictures looks back at sums without pictures, so the view stays the same.
      const here = ids.map((id) => byId.get(id)), clockOnly = here.every((s) => s.op === 't'), plain = !here.some((s) => hung(s.op)), ok = (k) => k && (!clockOnly || skillOf.get(k).op === 't') && (!plain || !hung(skillOf.get(k).op));
      const old = this.#fresh(this.due(ids)).find(ok) ?? [this.#shaky(ids, ok), this.#other(ids, ok)].find(ok);
      if (old) return this.#question(old, 'reminder');
    }
    if (this.course) return this.#question(this.#step(), 'learn');
    return this.#question(this.#choose(byId.get(ids[Math.floor(this.random() * ids.length)])), 'learn');
  }
  /** A sum the child surely knows, for a success at the end of a session: remembered best, or else the smallest ones. */
  easy() {
    this.asked++; const f = this.data.facts, all = SKILLS.filter((s) => !s.slow && ['sum', 'table'].includes(s.kind)).flatMap((s, i) => s.facts.map(([a, b]) => ({ k: key(s.op, a, b), rank: i + s.hard(a, b) }))).filter(({ k }) => !this.recent.includes(k) && this.#may(k));
    const known = all.filter(({ k }) => f[k]?.box >= 2 && !f[k].slow).sort((x, y) => f[y.k].box - f[x.k].box || x.rank - y.rank), from = (known.length > 3 ? known : all.filter(({ k }) => !f[k]?.slow && f[k]?.box !== 0).sort((x, y) => x.rank - y.rank)).slice(0, 10); this.form = 'answer';
    return this.#question(from[Math.floor(this.random() * from.length)].k, 'easy');
  }
  /** A question made only of reminders, or null when nothing is waiting. */
  nextReminder() {
    this.asked++;
    const again = this.retry.findIndex((r) => r.at <= this.asked);
    if (again >= 0) return this.#question(this.retry.splice(again, 1)[0].key, 'again');
    const k = this.#fresh(this.due())[0], left = k ? null : this.#skipped([]); if (left) return this.#question(left, 'learn');
    return k ? this.#question(k, 'reminder') : null;
  }
  #may(k) { const s = skillOf.get(k); return !!s && !this.shut.has(s.kind); }
  #fresh(keys) { return keys.filter((k) => !this.recent.includes(k)); }
  /** An earlier sum that went wrong last time, even if its day has not come yet. */
  #shaky(except, ok = () => true) {
    return this.#fresh(Object.keys(this.data.facts)).find((k) => this.data.facts[k].box === 0 && this.#may(k) && ok(k) && !except.includes(skillOf.get(k).id));
  }
  /** When nothing is due: a sum that was right but took long, or one that was left out. Both get their turn. */
  #other(except, ok = () => true) {
    const slow = () => this.#fresh(Object.keys(this.data.facts)).find((k) => this.data.facts[k].slow && this.#may(k) && ok(k) && !except.includes(skillOf.get(k).id));
    if (this.asked % 8 !== 4) return slow(); return this.random() < 0.5 ? slow() ?? this.#skipped(except, ok) : this.#skipped(except, ok) ?? slow();
  }
  /** A sum from an earlier lesson that never had its turn. */
  #skipped(except, ok = () => true) {
    const list = this.earlier.filter((id) => !except.includes(id)).flatMap((id) => { const s = byId.get(id); return s.facts.map(([a, b]) => key(s.op, a, b)); }).filter((k) => !this.data.facts[k] && !this.recent.includes(k) && ok(k));
    return list[Math.floor(this.random() * list.length)];
  }
  /** The next sum of a stop: new ones first, from easy to hard, and easier ones after mistakes or slow answers. */
  #step() {
    const f = this.data.facts, open = this.course.filter(({ k }) => !this.recent.includes(k)), least = Math.min(...open.map(({ k }) => f[k]?.box ?? -1)), pool = open.filter(({ k }) => (f[k]?.box ?? -1) === least);
    const at = clamp((this.asked - 1 + this.random()) / this.sums, 0, 0.999) * Math.max(0.3, 1 - this.misses * 0.25 - this.slows * 0.1); return pool[Math.floor(at * pool.length)].k;
  }
  #choose(skill) {
    const want = this.level(skill.id);
    let best = null, low = Infinity;
    for (const [a, b] of skill.facts) {
      const k = key(skill.op, a, b);
      if (this.recent.includes(k)) continue;
      const f = this.data.facts[k];
      const score = Math.abs(skill.hard(a, b) - want) + (f?.box ?? 0) * 0.2 + this.random() * 0.22;
      if (score < low) { low = score; best = k; }
    }
    return best;
  }
  #question(k, why) {
    const skill = skillOf.get(k), [a, b] = k.split(skill.op).map(Number), f = this.data.facts[k], lv = this.level(skill.id);
    this.recent = [...this.recent, k].slice(-4);
    // 2: every object is there to count. 1: one part is only a number. 0: numbers alone.
    let help = lv < 0.35 ? 2 : lv < 0.7 ? 1 : 0;
    if (why === 'again') help = 2; else if (why === 'easy') help = Math.min(help, 1);
    else if (f?.miss && f.box === 0) help = Math.max(help, 1);
    // Well-known sums are typed in: remembering an answer is worth more than spotting it.
    const ask = ASKS[skill.op], special = skill.op === 't' || !!ask, type = skill.op !== 't' && !ask?.build && !ask?.which && help === 0 && why !== 'again' && why !== 'easy' && why !== 'quiz' && (f?.box >= 2 || lv >= 0.85) && this.random() < 0.6;
    const answer = answerOf(skill.op, a, b), q = { key: k, type, skill: skill.id, op: ask?.kind === 'story' ? ask.base : skill.op, a, b, answer, help, why, form: 'answer', want: answer };
    // The same sum the other way round: with a missing part, or by finding the sum that fits an answer.
    if (ask) { q.help = Math.min(help, why === 'again' ? 2 : 1); if (ask.kind === 'story') Object.assign(q, { help: 0, tale: Math.floor(this.random() * TALES) }); else Object.assign(q, { pic: true, build: ask.build, which: !!ask.which }); }
    // On Mystery Island every new or reminded sum has a missing part. A retry after a mistake comes back as a plain sum with help.
    const forced = this.force && (why === 'learn' || why === 'reminder') && this.form === 'missing';
    if (forced) q.help = 0;
    if (!special && this.form !== 'answer' && (forced || help === 0 && why === 'learn')) {
      const others = this.form === 'match' ? this.#others(skill, a, b, answer) : [];
      if (this.form === 'missing') Object.assign(q, { form: 'missing', want: b, type: false });
      else if (others.length === 3) { const all = [[a, b], ...others].sort((x, y) => x[0] - y[0] || x[1] - y[1]); Object.assign(q, { form: 'match', sums: all, want: all.findIndex(([x, y]) => x === a && y === b), type: false }); }
    }
    return q;
  }
  /** Three sums of the same kind with other answers, close by. */
  #others(skill, a, b, answer) {
    const out = [], used = new Set([answer]);
    for (const [x, y] of skill.facts.map((f) => [f, Math.abs(answerOf(skill.op, ...f) - answer) + this.random() * 6]).sort((p, q) => p[1] - q[1]).map(([f]) => f)) { const n = answerOf(skill.op, x, y); if (!used.has(n)) { used.add(n); out.push([x, y]); } if (out.length === 3) break; }
    return out;
  }
  /** Four answers to pick from, with the mistakes children really make. */
  choices(q) {
    const { a, b, answer, op } = q;
    if (op === 't') return clockChoices(q, this.random); if (q.pic) return pictureChoices(q, this.random);
    if (q.form === 'match') return [0, 1, 2, 3];
    if (q.form === 'missing') { const near = op === 'x' || b < 11 ? [b + 1, b - 1, b + 2, b - 2, b + 3] : [b + 10, b - 10, b + 1, b - 1, b + 2]; return [b, ...near.filter((n) => n > 0).slice(0, 3)].sort((x, y) => x - y); }
    const s = this.random() < 0.5 ? 1 : -1; // so the right answer is not always in the same place
    const slips = op === 'x' ? [answer + s * b, answer - s * a, answer - s * b, answer + s * a, a + b, answer + 1, answer - 1] : answer > 20 || a > 20 ? [answer + s * 10, answer - s, answer - s * 10, answer + s, answer + 2, answer - 2] : [answer + 1, answer - 1, op === '+' ? Math.abs(a - b) : a + b, answer + 2, answer - 2, answer + 10, answer - 10];
    const top = op === 'x' ? 100 : Math.max(10, op === '-' ? a : answer > 20 ? 100 : answer + 4);
    const pool = [...new Set(slips)].filter((n) => n >= 0 && n <= top && n !== answer);
    for (let n = 0; pool.length < 3; n++) if (n !== answer && !pool.includes(n)) pool.push(n);
    // Near misses are always offered; the third is drawn from the rest.
    const third = pool.splice(2 + Math.floor(this.random() * (pool.length - 2)), 1)[0];
    return [answer, pool[0], pool[1], third].sort((x, y) => x - y);
  }
  /** `n` sums that mix some lessons, one from each in turn. `known`: the ones remembered best, for a race; otherwise any that came by, or else the easy ones.
   * `hard`: the hardest of what came by, for the big dragons of Challenge Island. Every second one has a missing number, and all of them where the lesson only asks that way.
   * `missing`: whether missing numbers may be asked at all. They wait until the child reached Mystery Island. */
  mix(lessons, n, known = false, hard = false, missing = hard) {
    const f = this.data.facts, used = new Set(); this.recent = [];
    return Array.from({ length: n }, (_, i) => {
      const { skill, from = 0, upto = 9 } = lessons[i % lessons.length], all = [skill].flat().flatMap((id) => { const s = byId.get(id); return s.facts.map(([a, b]) => ({ k: key(s.op, a, b), h: s.hard(a, b) })); }).filter(({ k, h }) => h >= from && h <= upto && !used.has(k));
      const met = all.filter(({ k }) => f[k]), best = known ? met.filter(({ k }) => f[k].box > 0 && !f[k].slow).sort((x, y) => f[y.k].box - f[x.k].box).slice(0, 8) : hard ? met.sort((x, y) => y.h - x.h).slice(0, Math.max(4, Math.ceil(met.length * 0.4))) : met;
      const list = best.length ? best : all.sort((x, y) => (hard ? y.h - x.h : x.h - y.h)).slice(0, 8), { k } = list[Math.floor(this.random() * list.length)]; used.add(k); this.form = 'answer';
      const q = this.#question(k, 'quiz'), only = lessons[i % lessons.length].forms?.every((x) => x === 'missing');
      if (hard && missing && (i % 2 || only) && q.form === 'answer' && !q.pic && q.tale === undefined && ['+', '-', 'x'].includes(q.op)) Object.assign(q, { form: 'missing', want: q.b, type: false, help: 0 });
      return q;
    });
  }
  /** How many days this sum has been left alone since it was learned, when it is a real memory test; otherwise 0. */
  waited(q) { const f = this.data.facts[q.key]; return f?.box > 0 && f.due <= this.now() ? RETURN_AFTER[f.box] : 0; }
  #pace(q) { return (q.help === 2 && !q.pic ? COUNTING : QUICK) * (skillOf.get(q.key).slow ?? 1); }
  /** Right at once and alone, but it took long: the child had to work hard for it. Comparing four sums may take a little longer. */
  slow(q, { tries, ms, helped }) { const limit = this.#pace(q) * (q.form === 'match' ? 3 : 2); return tries === 1 && !helped && ms > limit && ms < limit * AWAY; }
  /** Call once per question, when it has been solved. Returns true for a quick, unaided answer. */
  solved(q, { tries, ms, helped }) {
    const now = this.now(), f = (this.data.facts[q.key] ??= { box: 0, due: 0, n: 0, miss: 0 });
    f.n++;
    const alone = tries === 1, quick = alone && !helped && ms < this.#pace(q), slow = this.slow(q, { tries, ms, helped });
    const bump = (d) => { this.data.levels[q.skill] = Math.round(clamp(this.level(q.skill) + d) * 100) / 100; };
    if (!alone) this.misses++;
    // A slow sum is not known by heart yet: it does not move up, and returns tomorrow. It never costs an extra sum now.
    if (slow) { this.slows++; f.slow = 1; f.box = Math.max(1, f.box); f.due = Math.min(f.due > now ? f.due : Infinity, now + DAY - DAY / 4); bump(-0.05); this.streak = 0; return false; }
    if (!helped || !alone) delete f.slow;
    if (alone) {
      // Moving up needs time to pass: answering twice in a row is not remembering.
      if (f.box === 0 || f.due <= now) {
        f.box = Math.min(RETURN_AFTER.length - 1, f.box + 1);
        f.due = now + RETURN_AFTER[f.box] * DAY - DAY / 4; // a bit early, so "tomorrow morning" counts
      }
      if (!helped) bump(quick ? 0.12 : 0.05);
      this.streak = quick ? this.streak + 1 : 0;
    } else {
      f.miss++; f.box = Math.max(0, f.box - 2); if (f.miss && tries > 2) f.box = 0;
      f.due = now;
      this.retry.push({ key: q.key, at: this.asked + 3 });
      bump(-0.12); this.streak = 0;
    }
    return quick;
  }
  /** For the parents' page. */
  report() {
    return SKILLS.map((s) => {
      const seen = s.facts.map(([a, b]) => [key(s.op, a, b), a, b]).filter(([k]) => this.data.facts[k]);
      const of = (test) => seen.filter(([k]) => test(this.data.facts[k])).length, slow = (f) => f.box > 0 && !!f.slow;
      return {
        id: s.id, total: s.facts.length, solid: of((f) => f.box >= SOLID && !f.slow), growing: of((f) => f.box > 0 && f.box < SOLID && !f.slow), slow: of(slow), shaky: of((f) => f.box === 0),
        tricky: seen.filter(([k]) => this.data.facts[k].miss > 0 && this.data.facts[k].box < SOLID).sort((x, y) => this.data.facts[y[0]].miss - this.data.facts[x[0]].miss).slice(0, 4)
          .map(([k, a, b]) => ({ key: k, a, b, op: s.op, answer: answerOf(s.op, a, b) })),
      };
    });
  }
}

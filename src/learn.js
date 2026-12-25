// The learning engine: which sum comes next, how much help it gets, and when it returns.
// It knows nothing about dragons, so any story can sit on top of it.
const DAY = 864e5;
/** Days until a sum returns, by how often it was remembered. */
export const RETURN_AFTER = [0, 1, 3, 7, 14, 30];
export const SOLID = 3; // remembered on three separate days or more
const KNOWN = 9, ENOUGH = 0.9, WINDOW = 7;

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
  table(2),
  { id: 'tens+', op: '+', slow: 1.4, facts: [...pairs(tens, tens, (a, b) => a + b > 20 && a + b <= 100), ...some(pairs(two, tens, (a, b) => a + b < 100), 16)], hard: (a, b) => (a % 10 ? 0.6 : 0) + (a + b) / 300 },
  { id: 'tens-', op: '-', slow: 1.4, facts: [...pairs(tens, tens, (a, b) => a > 20 && a > b), ...some(pairs(two, tens, (a, b) => a > b), 16)], hard: (a, b) => (a % 10 ? 0.6 : 0) + (a + b) / 450 },
  { id: 'add100', op: '+', slow: 1.7, facts: some(pairs(two, ones, (a, b) => a + b <= 100), 40), hard: across('+') },
  { id: 'sub100', op: '-', slow: 1.7, facts: some(pairs(two, ones, () => true), 40), hard: across('-') },
  { id: 'both+', op: '+', slow: 3, facts: some(pairs(range(12, 88), range(12, 88), (a, b) => a % 10 && b % 10 && a + b <= 100), 40), hard: across('+') },
  { id: 'both-', op: '-', slow: 3, facts: some(pairs(two, range(12, 88), (a, b) => b % 10 && a - b >= 3), 40), hard: across('-') },
  ...[10, 5, 3, 4, 6, 9, 7, 8].map(table),
];
const byId = new Map(SKILLS.map((s) => [s.id, s]));
const key = (op, a, b) => `${a}${op}${b}`;
const answerOf = (op, a, b) => (op === '+' ? a + b : op === '-' ? a - b : a * b);
const skillOf = new Map(SKILLS.flatMap((s) => s.facts.map(([a, b]) => [key(s.op, a, b), s])));
const clamp = (v) => Math.min(1, Math.max(0, v));

export class Learner {
  /** `data` is plain JSON that the caller saves. */
  constructor(data = {}, { now = () => Date.now(), random = Math.random } = {}) {
    this.data = data; this.now = now; this.random = random;
    data.facts ??= {}; data.levels ??= {}; data.stops ??= {};
    this.begin();
  }
  /** Forgets the short-term queue, keeps everything learned. With a stop, its sums are worked through until they are known. */
  begin(stop = null, lesson = null) { this.asked = 0; this.recent = []; this.retry = []; this.streak = 0; this.rough = 0; this.gentle = false; this.form = 'answer'; this.course = lesson && this.plan(stop, lesson); }
  /** All sums of a stop, from easy to hard, with how far each one is. That part is saved. */
  plan(stop, { skill, need, upto = 9 }) {
    const ids = [skill].flat(), list = ids.flatMap((id) => { const s = byId.get(id); return s.facts.map(([a, b]) => [key(s.op, a, b), s.hard(a, b)]); }).filter(([, h]) => h <= upto).sort((x, y) => x[1] - y[1]);
    // What was learned before this stop was opened counts, except in a mix: a mix is a test.
    const got = (this.data.stops[stop] ??= ids.length > 1 ? {} : Object.fromEntries(list.filter(([k]) => this.data.facts[k]?.box > 0).map(([k]) => [k, this.data.facts[k].box > 1 ? KNOWN : Math.min(1, need - 1)]).filter(([, n]) => n)));
    return { keys: list.map(([k]) => k), need, got };
  }
  /** How far a stop is: `part` runs from 0 to 1. It is `done` when every sum was right and nearly all are known; the rest returns in reviews. */
  progress({ keys, need, got } = this.course) {
    const known = keys.filter((k) => got[k] === KNOWN).length, done = keys.every((k) => got[k] >= 1) && known >= keys.length * ENOUGH;
    return { known, total: keys.length, done, part: done ? 1 : Math.min(0.99, keys.reduce((n, k) => n + Math.min(need, got[k] ?? 0), 0) / (keys.length * need)) };
  }
  /** After a hard round, the next one has easy wins and pictures in it. */
  nextRound(form) { this.gentle = this.rough >= 3; this.rough = 0; this.form = form; }
  /** Forgets the bookkeeping of a stop that is finished. */
  close(stop) { delete this.data.stops[stop]; this.course = null; }
  level(id) { return this.data.levels[id] ?? 0; }
  /** The sums of one skill that were asked before, as pairs. */
  met(id) { return byId.get(id).facts.filter(([a, b]) => this.data.facts[key(byId.get(id).op, a, b)]); }
  record(k) { return this.data.facts[k]; }

  /** Sums learned earlier that are ready to be remembered again, most overdue first. */
  due(except = []) {
    const now = this.now();
    return Object.entries(this.data.facts)
      .filter(([k, f]) => f.box > 0 && f.due <= now && skillOf.has(k) && !except.includes(skillOf.get(k).id))
      .sort((a, b) => a[1].due - b[1].due).map(([k]) => k);
  }
  /** `skills` is one skill, or a few to mix. During a stop, its own sums come from the plan. */
  next(skills) {
    const ids = [skills].flat();
    this.asked++;
    const again = this.retry.findIndex((r) => r.at <= this.asked);
    if (again >= 0) return this.#question(this.retry.splice(again, 1)[0].key, 'again');
    if (this.asked % 4 === 0) {
      const old = this.#fresh(this.due(ids))[0] ?? this.#shaky(ids) ?? (this.course && this.#fresh(this.due()).find((k) => this.course.got[k] === KNOWN));
      if (old) return this.#question(old, 'reminder');
    }
    if (this.course) return this.#question(this.#step(), 'learn');
    return this.#question(this.#choose(byId.get(ids[Math.floor(this.random() * ids.length)])), 'learn');
  }
  /** A question made only of reminders, or null when nothing is waiting. */
  nextReminder() {
    this.asked++;
    const again = this.retry.findIndex((r) => r.at <= this.asked);
    if (again >= 0) return this.#question(this.retry.splice(again, 1)[0].key, 'again');
    const k = this.#fresh(this.due())[0];
    return k ? this.#question(k, 'reminder') : null;
  }
  #fresh(keys) { return keys.filter((k) => !this.recent.includes(k)); }
  /** An earlier sum that went wrong last time, even if its day has not come yet. */
  #shaky(except) {
    return this.#fresh(Object.keys(this.data.facts)).find((k) => this.data.facts[k].box === 0 && skillOf.has(k) && !except.includes(skillOf.get(k).id));
  }
  /** The next sum of the plan: a few at a time, easy ones first, so each returns soon but never at once. */
  #step() {
    const { keys, got } = this.course, open = keys.filter((k) => got[k] !== KNOWN), any = (list) => list[Math.floor(this.random() * list.length)];
    const wins = this.#fresh([...keys.filter((k) => got[k] === KNOWN), ...Object.keys(this.data.facts).filter((k) => this.data.facts[k].box > 1 && skillOf.has(k))]);
    if (this.gentle && this.asked % 2 && wins.length) return any(wins);
    const busy = open.filter((k) => got[k]), fresh = this.#fresh([...busy, ...open.filter((k) => !got[k])].slice(0, WINDOW));
    return any(fresh) ?? any(wins) ?? any(keys.filter((k) => k !== this.recent.at(-1)));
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
    if (why === 'again') help = 2;
    else if ((!f && lv < 0.95) || this.gentle) help = Math.max(help, 1);
    else if (f?.miss && f.box === 0) help = Math.max(help, 1);
    // Well-known sums are typed in: remembering an answer is worth more than spotting it.
    const type = help === 0 && why !== 'again' && (f?.box >= 2 || lv >= 0.85) && this.random() < 0.6;
    const answer = answerOf(skill.op, a, b), q = { key: k, type, skill: skill.id, op: skill.op, a, b, answer, help, why, form: 'answer', want: answer };
    // The same sum the other way round: with a missing part, or by finding the sum that fits an answer.
    if (this.form !== 'answer' && help === 0 && why === 'learn' && f?.box > 0) {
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
  /** How many days this sum has been left alone since it was learned, when it is a real memory test; otherwise 0. */
  waited(q) { const f = this.data.facts[q.key]; return f?.box > 0 && f.due <= this.now() ? RETURN_AFTER[f.box] : 0; }
  /** Call once per question, when it has been solved. Returns true for a quick, unaided answer. */
  solved(q, { tries, ms, helped }) {
    const now = this.now(), f = (this.data.facts[q.key] ??= { box: 0, due: 0, n: 0, miss: 0 });
    f.n++;
    const alone = tries === 1, again = f.box > 0 && f.due <= now, quick = alone && !helped && ms < (q.help === 2 ? 9000 : 7000) * (skillOf.get(q.key).slow ?? 1);
    const bump = (d) => { this.data.levels[q.skill] = Math.round(clamp(this.level(q.skill) + d) * 100) / 100; };
    const got = this.course?.got; let learned = false;
    if (got && this.course.keys.includes(q.key) && got[q.key] !== KNOWN) {
      const n = alone ? (got[q.key] ?? 0) + (helped ? 0.5 : 1) : Math.max(0, (got[q.key] ?? 0) - 0.5), { need } = this.course;
      // Known means right often enough and quickly at the end, or remembered from another day. Slow but sure is fine too, a little later.
      learned = alone && !helped && ((quick && (n > need - 0.5 || again)) || n > need + 0.5); got[q.key] = learned ? KNOWN : n;
      const twin = key(q.op, q.b, q.a); // 3 + 8 is nearly there once 8 + 3 is known, but it is still asked.
      if (learned && q.op !== '-' && this.course.keys.includes(twin)) got[twin] = Math.max(got[twin] ?? 0, need - 1.1);
    }
    this.learned = learned; if (!alone) this.rough++;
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
      const of = (test) => seen.filter(([k]) => test(this.data.facts[k])).length;
      return {
        id: s.id, total: s.facts.length, solid: of((f) => f.box >= SOLID), growing: of((f) => f.box > 0 && f.box < SOLID), shaky: of((f) => f.box === 0),
        tricky: seen.filter(([k]) => this.data.facts[k].miss > 0 && this.data.facts[k].box < SOLID).sort((x, y) => this.data.facts[y[0]].miss - this.data.facts[x[0]].miss).slice(0, 4)
          .map(([, a, b]) => ({ a, b, op: s.op, answer: answerOf(s.op, a, b) })),
      };
    });
  }
}

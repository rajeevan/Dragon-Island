// The learning engine: which sum comes next, how much help it gets, and when it returns.
// It knows nothing about dragons, so any story can sit on top of it.
const DAY = 864e5;
/** Days until a sum returns, by how often it was remembered. */
export const RETURN_AFTER = [0, 1, 3, 7, 14, 30];
export const SOLID = 3; // remembered on three separate days or more

const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
const pairs = (as, bs, ok) => as.flatMap((a) => bs.filter((b) => ok(a, b)).map((b) => [a, b]));

/** The learning path, in order. `hard` runs from 0 (easy) to 1. */
export const SKILLS = [
  { id: 'add10', op: '+', facts: pairs(range(1, 9), range(1, 9), (a, b) => a + b <= 10), hard: (a, b) => (a + b - 2) / 8 },
  { id: 'sub10', op: '-', facts: pairs(range(2, 10), range(1, 9), (a, b) => a - b >= 1), hard: (a, b) => (a - 2) / 16 + Math.min(b, a - b) / 10 },
  { id: 'add20', op: '+', facts: pairs(range(2, 10), range(2, 10), (a, b) => a + b > 10), hard: (a, b) => (a === 10 || b === 10 ? 0 : a === b ? 0.25 : 0.2 + (Math.min(a, b) - 2) / 8) },
  { id: 'sub20', op: '-', facts: pairs(range(11, 20), range(2, 10), (a, b) => a - b <= 10 && a - b >= 1), hard: (a, b) => (b === 10 || a - b === 10 ? 0 : 0.25 + Math.min(b, a - b) / 12) },
  { id: 'x2', op: 'x', facts: range(1, 10).map((a) => [a, 2]), hard: (a) => (a === 10 ? 0.4 : (a - 1) / 9) },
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
    data.facts ??= {}; data.levels ??= {};
    this.begin();
  }
  /** Start of a stop: forgets the short-term queue, keeps everything learned. */
  begin() { this.asked = 0; this.recent = []; this.retry = []; this.streak = 0; }
  level(id) { return this.data.levels[id] ?? 0; }
  record(k) { return this.data.facts[k]; }

  /** Sums learned earlier that are ready to be remembered again, most overdue first. */
  due(exceptSkill) {
    const now = this.now();
    return Object.entries(this.data.facts)
      .filter(([k, f]) => f.box > 0 && f.due <= now && skillOf.has(k) && skillOf.get(k).id !== exceptSkill)
      .sort((a, b) => a[1].due - b[1].due).map(([k]) => k);
  }
  next(skillId, { easy = 1 } = {}) {
    this.asked++;
    const again = this.retry.findIndex((r) => r.at <= this.asked);
    if (again >= 0) return this.#question(this.retry.splice(again, 1)[0].key, 'again');
    if (this.asked % 4 === 0) {
      const old = this.#fresh(this.due(skillId))[0] ?? this.#shaky(skillId);
      if (old) return this.#question(old, 'reminder');
    }
    return this.#question(this.#choose(byId.get(skillId), easy), 'learn');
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
  #shaky(exceptSkill) {
    return this.#fresh(Object.keys(this.data.facts)).find((k) => this.data.facts[k].box === 0 && skillOf.has(k) && skillOf.get(k).id !== exceptSkill);
  }
  #choose(skill, easy) {
    const want = this.level(skill.id) * easy;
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
    else if (f?.miss && f.box === 0) help = Math.max(help, 1);
    return { key: k, skill: skill.id, op: skill.op, a, b, answer: answerOf(skill.op, a, b), help, why };
  }
  /** Four answers to pick from, with the mistakes children really make. */
  choices(q) {
    const { a, b, answer, op } = q;
    const slips = op === 'x' ? [answer + b, answer - b, a + b, answer + 1, answer - 1] : [answer + 1, answer - 1, op === '+' ? Math.abs(a - b) : a + b, answer + 2, answer - 2, answer + 10, answer - 10];
    const top = Math.max(10, op === '-' ? a : answer + 4);
    const pool = [...new Set(slips)].filter((n) => n >= 0 && n <= top && n !== answer);
    for (let n = 0; pool.length < 3; n++) if (n !== answer && !pool.includes(n)) pool.push(n);
    // Near misses are always offered; the third is drawn from the rest.
    const third = pool.splice(2 + Math.floor(this.random() * (pool.length - 2)), 1)[0];
    return [answer, pool[0], pool[1], third].sort((x, y) => x - y);
  }
  /** Call once per question, when it has been solved. Returns true for a quick, unaided answer. */
  solved(q, { tries, ms, helped }) {
    const now = this.now(), f = (this.data.facts[q.key] ??= { box: 0, due: 0, n: 0, miss: 0 });
    f.n++;
    const alone = tries === 1, quick = alone && !helped && ms < (q.help === 2 ? 9000 : 7000);
    const bump = (d) => { this.data.levels[q.skill] = Math.round(clamp(this.level(q.skill) + d) * 100) / 100; };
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

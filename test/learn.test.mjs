import assert from 'node:assert/strict';
import { Learner, SKILLS } from '../src/learn.js';
import { LESSONS, ROUND } from '../src/lessons.js';
import { makeRng } from '../src/util.js';
const DAY = 864e5;
const make = (seed = 1, data = {}) => { const c = { t: 1e12 }; const L = new Learner(data, { now: () => c.t, random: makeRng(seed) }); return { L, c }; };

// Every question is right, in range and offers four different answers.
for (const s of SKILLS) for (let seed = 0; seed < 40; seed++) {
  const { L } = make(seed); L.data.levels[s.id] = seed / 40;
  for (let i = 0; i < 20; i++) {
    const q = L.next(s.id), c = L.choices(q);
    assert.equal(q.answer, q.op === '+' ? q.a + q.b : q.op === '-' ? q.a - q.b : q.a * q.b);
    assert.equal(new Set(c).size, 4); assert.ok(c.includes(q.answer)); assert.ok(c.every((n) => n >= 0));
    L.solved(q, { tries: 1, ms: 3000 });
  }
}
{ // No sum belongs to two skills, all tables are there, and nothing goes past 100.
  const keys = SKILLS.flatMap((s) => s.facts.map(([a, b]) => `${a}${s.op}${b}`)); assert.equal(new Set(keys).size, keys.length);
  for (let a = 1; a <= 10; a++) for (let b = 2; b <= 10; b++) assert.ok(keys.includes(`${a}x${b}`));
  for (const s of SKILLS) for (const [a, b] of s.facts) { const n = s.op === '+' ? a + b : s.op === '-' ? a - b : a * b; assert.ok(n >= 1 && n <= 100 && a <= 100, `${a}${s.op}${b}`); }
  for (const s of SKILLS) { const h = s.facts.map(([a, b]) => s.hard(a, b)); assert.ok(Math.min(...h) < 0.3 && Math.max(...h) > 0.6, `${s.id} runs from easy to hard`); }
}
{ // Mixed stops use every skill they name, and only known sums are typed.
  const { L } = make(9), ids = ['x2', 'x5', 'x10'], seen = new Set();
  for (let i = 0; i < 40; i++) { const q = L.next(ids); seen.add(q.skill); if (q.type) assert.equal(q.help, 0); L.solved(q, { tries: 1, ms: 2000 }); }
  assert.deepEqual([...seen].sort(), ids.sort());
}
{ // A missed sum returns three questions later, with its pictures.
  const { L } = make(); L.data.levels.add10 = 1; const q = L.next('add10');
  assert.equal(q.help, 0); L.solved(q, { tries: 2, ms: 9000 });
  const later = [1, 2, 3].map(() => { const x = L.next('add10'); L.solved(x, { tries: 1, ms: 3000 }); return x; });
  assert.notEqual(later[0].key, q.key); assert.equal(later[2].key, q.key); assert.equal(later[2].help, 2);
}
{ // Quick answers make it harder and remove pictures; mistakes bring them back.
  const { L } = make(3), helps = [];
  for (let i = 0; i < 9; i++) { const q = L.next('add10'); helps.push(q.help); L.solved(q, { tries: 1, ms: 2000 }); }
  assert.equal(helps[0], 2); assert.equal(helps[8], 0);
  for (let i = 0; i < 4; i++) L.solved(L.next('add10'), { tries: 3, ms: 9000 });
  assert.ok(L.level('add10') < 0.7);
}
{ // Learned sums return after 1, 3, 7 and 14 days, and not before.
  const { L, c } = make(); const q = L.next('add10'); L.solved(q, { tries: 1, ms: 2000 });
  for (const d of [1, 3, 7, 14]) {
    c.t += d * DAY - DAY / 2; assert.equal(L.due().length, 0, `too early before ${d}`);
    c.t += DAY / 2; assert.deepEqual(L.due(), [q.key]);
    L.begin(); const r = L.nextReminder(); assert.equal(r.why, 'reminder'); L.solved(r, { tries: 1, ms: 2000 });
  }
  assert.equal(L.report()[0].solid, 1);
}
{ // Old material is mixed into a new stop.
  const { L, c } = make(5);
  for (let i = 0; i < 8; i++) L.solved(L.next('add10'), { tries: 1, ms: 2000 });
  c.t += 2 * DAY; L.begin();
  const why = Array.from({ length: 8 }, () => { const q = L.next('sub10'); L.solved(q, { tries: 1, ms: 2000 }); return q; }).filter((q) => q.why === 'reminder');
  assert.equal(why.length, 2); assert.ok(why.every((q) => q.skill === 'add10'));
}
{ // Memory tests are told apart from ordinary practice.
  const { L, c } = make(); const q = L.next('add10'); assert.equal(L.waited(q), 0); L.solved(q, { tries: 1, ms: 2000 }); assert.equal(L.waited(q), 0); c.t += DAY; assert.equal(L.waited(q), 1);
}
{ // A stop is done only when every one of its sums was asked and answered right, and most are known. Nothing is skipped.
  for (const [chance, ms, most] of [[1, 2500, 170], [0.85, 6000, 260], [0.72, 12000, 480]]) {
    const { L, c } = make(5), rnd = makeRng(8);
    LESSONS.forEach((l, i) => {
      L.begin(i, l); const right = new Set(), all = L.course.keys, had = new Set(all.filter((k) => L.course.got[k])); let n = 0, part = 0, last = null, form = 0;
      while (!L.progress().done) {
        const q = L.next(l.skill), pick = L.choices(q), tries = rnd() < chance ? 1 : 2; assert.notEqual(q.key, last, 'never the same sum twice in a row'); last = q.key;
        assert.equal(new Set(pick).size, 4); assert.ok(pick.includes(q.want)); if (q.form !== 'answer') { assert.equal(q.type, false); assert.equal(q.help, 0); }
        if (q.form === 'match') assert.deepEqual(q.sums.map(([a, b]) => (q.op === '+' ? a + b : q.op === '-' ? a - b : a * b) === q.answer), [0, 1, 2, 3].map((k) => k === q.want));
        if (tries === 1) right.add(q.key); L.solved(q, { tries, ms, helped: false });
        if (++n % ROUND === 0) L.nextRound(['answer', 'missing', 'answer', 'match'][++form % 4]); if (n % 40 === 0) c.t += DAY;
        assert.ok(n < most, `stop ${i} ends, also at ${chance}`); part = Math.max(part, L.progress().part);
      }
      assert.ok(all.every((k) => right.has(k) || had.has(k)), `stop ${i} asks everything`); assert.ok(L.progress().known >= all.length * 0.9); assert.equal(L.progress().part, 1); L.close(i); assert.equal(L.data.stops[i], undefined); c.t += DAY;
    });
  }
}
{ // Leaving a stop halfway keeps what was done, and a saved copy goes on from there.
  const { L } = make(6); L.begin(3, LESSONS[3]); for (let i = 0; i < 50; i++) L.solved(L.next('add20'), { tries: 1, ms: 2500 });
  const before = L.progress(); assert.ok(before.known > 5 && !before.done); const { L: M } = make(7, JSON.parse(JSON.stringify(L.data))); M.begin(3, LESSONS[3]); assert.deepEqual(M.progress(), before);
}
{ // Help from the pictures counts for half, and never makes a sum known.
  const { L } = make(2); L.begin(0, LESSONS[0]); for (let i = 0; i < 60; i++) L.solved(L.next('add10'), { tries: 1, ms: 2000, helped: true }); assert.equal(L.progress().known, 0);
}
console.log('learning engine: all checks passed');

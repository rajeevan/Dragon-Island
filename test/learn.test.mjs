import assert from 'node:assert/strict';
import { Learner, SKILLS } from '../src/learn.js';
import { ahead, CLOCKS_FROM, EXTRA, FROM, hangs, shoots, LESSONS, SUMS, TABLES_FROM, before, formsOf, MISSING_FROM } from '../src/lessons.js';
import { ASKS, TALES, answerOf } from '../src/measures.js';
import { makeRng } from '../src/util.js';
const DAY = 864e5;
const make = (seed = 1, data = {}) => { const c = { t: 1e12 }; const L = new Learner(data, { now: () => c.t, random: makeRng(seed) }); return { L, c }; };

// Every question is right, in range and offers four different answers.
for (const s of SKILLS) for (let seed = 0; seed < 40; seed++) {
  const { L } = make(seed); L.data.levels[s.id] = seed / 40;
  for (let i = 0; i < 20; i++) {
    const q = L.next(s.id), c = L.choices(q);
    assert.equal(q.answer, q.op === '+' ? q.a + q.b : q.op === '-' ? q.a - q.b : q.op === 't' ? (q.a + q.b) % 720 : q.op === 'x' ? q.a * q.b : answerOf(q.op, q.a, q.b));
    assert.equal(new Set(c).size, q.which ? (s.id === 'heavy1' && q.a > 5 ? 2 : q.op === 'i' ? 2 : 3) : 4, q.key); assert.ok(c.includes(q.answer)); assert.ok(c.every((n) => n >= 0));
    L.solved(q, { tries: 1, ms: 3000 });
  }
}
{ // No sum belongs to two skills, all tables are there, and nothing goes past 100.
  const keys = SKILLS.flatMap((s) => s.facts.map(([a, b]) => `${a}${s.op}${b}`)); assert.equal(new Set(keys).size, keys.length);
  for (let a = 1; a <= 10; a++) for (let b = 2; b <= 10; b++) assert.ok(keys.includes(`${a}x${b}`));
  for (const s of SKILLS) for (const [a, b] of s.facts) { if (s.op === 't') { assert.ok(a >= 0 && a < 720 && b >= 0 && b <= 180, `${a}t${b}`); continue; } const n = answerOf(s.op, a, b); assert.ok(n >= (ASKS[s.op]?.which ? 0 : 1) && n <= 100 && a <= 100, `${a}${s.op}${b}`); }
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
{ // A right answer that took long: no step up, easier sums, back the next day, and no extra sum in the stop.
  const { L, c } = make(4), slow = { tries: 1, ms: 25000 }; L.data.levels.add10 = 0.5; const q = L.next('add10'); assert.equal(L.slow(q, slow), true); assert.equal(L.slow(q, { tries: 1, ms: 10000 }), false); assert.equal(L.slow(q, { tries: 1, ms: 6e5 }), false, 'gone for a while is not slow'); assert.equal(L.slow(q, { ...slow, helped: true }), false);
  L.solved(q, slow); assert.equal(L.level('add10'), 0.45); assert.equal(L.misses, 0); assert.equal(L.retry.length, 0); assert.deepEqual([L.report()[0].slow, L.report()[0].growing], [1, 0]);
  L.begin(); for (let i = 0; i < 3; i++) L.solved(L.next('sub10'), { tries: 1, ms: 2000 }); L.asked = 7; assert.equal(L.next('sub10').key, q.key, 'it has its turn in a later stop');
  const f = L.record(q.key); f.box = 3; f.due = c.t; L.solved(q, slow); assert.equal(f.box, 3); assert.equal(L.report()[0].solid, 0); c.t += DAY; assert.deepEqual(L.due(['sub10']), [q.key]); L.solved(q, { tries: 1, ms: 2000 }); assert.equal(f.box, 4); assert.equal(L.report()[0].solid, 1); assert.equal(f.slow, undefined);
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
{ // Every stop is short, asks new sums first, brings mistakes back at once, and the other forms are right too.
  for (const chance of [1, 0.85, 0.6]) {
    const { L, c } = make(5), rnd = makeRng(8), forms = new Set();
    LESSONS.forEach((l, i) => {
      L.begin(l, SUMS, before(i)); let n = 0, last = null; const skills = [l.skill].flat(), missed = new Set(), met = new Set(Object.keys(L.data.facts));
      while (n < SUMS + Math.min(EXTRA, L.misses)) {
        L.form = formsOf(i)[n < SUMS / 2 ? 0 : 1]; const q = L.next(l.skill), pick = L.choices(q), tries = rnd() < chance ? 1 : 2; assert.notEqual(q.key, last, 'never the same sum twice in a row'); last = q.key; forms.add(q.form);
        assert.equal(new Set(pick).size, pick.length); assert.ok(q.which ? pick.length >= 2 : pick.length === 4); assert.ok(pick.includes(q.want)); if (q.form !== 'answer') { assert.equal(q.type, false); assert.equal(q.help, 0); }
        if (q.form === 'match') assert.deepEqual(q.sums.map(([a, b]) => (q.op === '+' ? a + b : q.op === '-' ? a - b : a * b) === q.answer), [0, 1, 2, 3].map((k) => k === q.want));
        if (q.why === 'learn') { assert.ok(skills.includes(q.skill)); if (skills.length === 1 && L.course.some(({ k }) => !met.has(k))) assert.ok(!met.has(q.key), `stop ${i} asks new sums first`); }
        if (q.why === 'again') missed.delete(q.key); met.add(q.key); if (tries > 1 && n < SUMS) missed.add(q.key); L.solved(q, { tries, ms: 4000, helped: false }); n++;
      }
      assert.ok(n >= SUMS && n <= SUMS + EXTRA); if (chance > 0.8) assert.ok(missed.size <= 2); c.t += DAY / 2;
    });
    if (chance === 1) assert.equal(forms.size, 3); for (let b = 2; b <= 10; b++) { const n = SKILLS.find((s) => s.id === `x${b}`).facts.filter(([a]) => L.record(`${a}x${b}`)).length; assert.ok(n >= 6, `table of ${b}: ${n} sums seen`); }
  }
}
{ // Missing numbers and "which one makes 7?" start halfway, on Mystery Island. Before it every sum is asked straight.
  assert.equal(MISSING_FROM, 48);
  for (let i = 0; i < MISSING_FROM; i++) assert.deepEqual(formsOf(i), ['answer', 'answer'], `stop ${i}`);
  const { L } = make(4);
  for (let i = 0; i < MISSING_FROM; i++) { L.begin(LESSONS[i], SUMS, before(i)); for (let n = 0; n < SUMS; n++) { L.form = formsOf(i)[n < SUMS / 2 ? 0 : 1]; const q = L.next(LESSONS[i].skill); assert.equal(q.form, 'answer', `stop ${i}`); L.solved(q, { tries: 1, ms: 3000 }); } }
  assert.ok(formsOf(MISSING_FROM).every((f) => f === 'missing'));
}
{ // Six islands of plus and minus come before the first table, and a table learned in an older version waits until then.
  assert.equal(TABLES_FROM, 54); assert.ok(LESSONS.slice(0, 54).every((l) => [l.skill].flat().every((id) => id[0] !== 'x')));
  const { L, c } = make(3), ops = {}; for (const b of [1, 2, 3, 4, 5]) L.data.facts[`${b}x2`] = { box: b % 2, due: 0, n: 1, miss: 0 }; L.shut = ahead(0); assert.equal(L.due().length, 0);
  for (let i = 0; i < 54; i++) { L.begin(LESSONS[i], SUMS, before(i)); for (let n = 0; n < SUMS; n++) { const q = L.next(LESSONS[i].skill); ops[q.op] = (ops[q.op] ?? 0) + 1; L.solved(q, { tries: 1, ms: 3000 }); } c.t += DAY / 2; }
  assert.equal(ops.x, undefined); assert.ok(ops['+'] > 110 && ops['-'] > 110, JSON.stringify(ops)); L.shut = ahead(108); assert.ok(L.due().some((k) => k.includes('x'))); console.log(`before the first table: ${ops['+']} plus and ${ops['-']} minus sums`);
}
{ // Clock Island starts at stop 96, and clock facts wait until then.
  assert.equal(CLOCKS_FROM, 96);
  const { L } = make(6);
  L.data.facts['210t30'] = { box: 1, due: 0, n: 1, miss: 0 };
  L.shut = ahead(95);
  assert.equal(L.due().length, 0);
  L.shut = ahead(96);
  assert.deepEqual(L.due(), ['210t30']);
  // Asking past `sums` with no misses must never index past the end of `pool` in #step().
  L.begin(LESSONS[CLOCKS_FROM], SUMS, before(CLOCKS_FROM));
  for (let i = 0; i < SUMS + 4; i++) {
    const q = L.next(LESSONS[CLOCKS_FROM].skill);
    assert.ok(q && q.key);
    L.solved(q, { tries: 1, ms: 2000 });
  }
}
{ // Money, lengths, weights and stories each have an island, and are not asked before it.
  assert.deepEqual([FROM.parity, FROM.money, FROM.pattern, FROM.length, FROM.graph, FROM.weight, FROM.story], [36, 42, 60, 72, 78, 90, 102]); assert.equal(LESSONS.length, 108);
  assert.deepEqual(LESSONS.map((_, i) => i).filter((i) => i % 6 === 0 && hangs(i)), [36, 42, 60, 72, 78, 90, 96]); for (let i = 0; i < 108; i++) if (hangs(i) || i >= 102) assert.equal(shoots(i), false);
  const { L } = make(2); L.data.facts['12c0'] = { box: 1, due: 0, n: 1, miss: 0 }; L.data.facts[SKILLS.find((s) => s.id === 'tale1').facts[0].join('s')] = { box: 1, due: 0, n: 1, miss: 0 }; L.shut = ahead(41); assert.deepEqual(L.due(), []); L.shut = ahead(42); assert.deepEqual(L.due(), ['12c0']); L.shut = ahead(104); assert.equal(L.due().length, 2);
  for (let i = 0; i < 40; i++) { const q = L.next('tale1'); assert.equal(q.op, '+'); assert.ok(q.tale >= 0 && q.tale < TALES); assert.ok(q.key.includes('s')); L.solved(q, { tries: 1, ms: 3000 }); }
}
{ // The boss dragon mixes the whole island, and the side quest only asks what the child knows when there is enough of it.
  const { L } = make(7); for (let land = 0; land < 18; land++) { const own = LESSONS.slice(land * 6, land * 6 + 6), ids = new Set(own.flatMap((l) => l.skill)), qs = L.mix(own, 5); assert.equal(new Set(qs.map((q) => q.key)).size, 5); assert.ok(qs.every((q) => ids.has(q.skill) && q.form === 'answer' && !q.type)); assert.equal(L.mix(own, 8, true).length, 8); }
}
console.log('learning engine: all checks passed');

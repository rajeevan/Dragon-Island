import assert from 'node:assert/strict';
import { Energy } from '../src/energy.js';
import { History } from '../src/history.js';
import { Learner } from '../src/learn.js';
import { BACK, payBack } from '../src/earn.js';
const at = (min, limit = 0) => { const c = { t: 1e12 }, E = new Energy({}, { limit: () => limit, now: () => c.t }); E.played(0); E.played(min * 60); return Object.assign(E, { c }); }, times = (E, n, x) => { for (let i = 0; i < n; i++) E.note(x); return E; };
{ // A child who does well is left alone, however long it plays. New and harder sums give one sign, which is not enough.
  assert.equal(times(at(40), 20, { ms: 5000, pace: 4500 }).low, false); assert.equal(times(at(8), 4, { wrong: 1, ms: 9000 }).low, false); assert.equal(times(at(16), 4, { wrong: 1, ms: 9000 }).low, true); }
{ // Slower than its own pace, not slower than others. A very long wait says nothing.
  assert.deepEqual(times(at(8), 3, { ms: 9500, pace: 5000 }).signs, ['slower']); assert.deepEqual(times(at(8), 3, { ms: 9500, pace: 8000 }).signs, []); assert.deepEqual(times(at(8), 3, { ms: 300000, pace: 5000 }).signs, []); }
{ // Signs together. Early on they only bring easy sums; later also the break.
  const x = { wrong: 1, hasty: 1, ms: 3000 }; assert.deepEqual(times(at(2), 3, x).signs, ['wrong', 'hasty']); const a = times(at(2), 3, x), b = times(at(6), 3, x); assert.deepEqual([a.low, a.ready, b.low, b.ready], [true, false, true, true]);
  b.fresh(true); times(b, 3, x); assert.equal(b.low, false, 'playing on gives five quiet minutes'); b.played(301); assert.equal(b.low, true); }
{ // Mistakes in sums the child knows weigh more. Asking for help now and then is fine.
  assert.deepEqual(times(at(6), 2, { wrong: 1, known: true }).signs, ['wrong']); assert.deepEqual(times(at(6), 2, { wrong: 1 }).signs, []); assert.deepEqual(times(at(6), 2, { asked: true }).signs, []); assert.deepEqual(times(at(6), 3, { asked: true }).signs, ['help']); }
{ // The time set by parents. A long pause starts a new session, a short one does not.
  const E = at(14, 15); assert.equal(E.low, false); E.c.t += 6e5; E.played(61); assert.deepEqual([E.low, E.why], [true, ['time']]); const again = new Energy(JSON.parse(JSON.stringify(E.data)), { limit: () => 15, now: () => E.c.t }); assert.equal(again.low, true, 'loading the page again does not start over'); E.c.t += 31 * 6e4; E.played(5); assert.equal(E.low, false); }
{ const c = { t: new Date(2026, 0, 5, 10).getTime() }, H = new History({}, () => c.t), q = { key: '3+4', skill: 'add10', op: '+', a: 3, b: 4 }, add = (n, ms) => { for (let i = 0; i < n; i++) H.answer(q, { tries: 1, helped: false, ms }); };
  add(5, 4000); c.t += 864e5; assert.equal(H.pace('add10'), null); add(5, 6000); assert.equal(H.pace('add10'), null, 'today is not part of the usual pace'); c.t += 864e5; assert.equal(H.pace('add10'), 5000); }
{ // Easy sums: known ones, never one that is slow or shaky, never a table too early.
  const L = new Learner({ facts: { '3+4': { box: 3, due: 9e15, n: 3, miss: 0 }, '2+2': { box: 0, due: 0, n: 3, miss: 3 }, '7x8': { box: 5, due: 9e15, n: 3, miss: 0 }, '1+1': { box: 3, due: 9e15, n: 1, miss: 0, slow: 1 } } }); L.tables = false; L.begin({ skill: 'both+' });
  for (let i = 0; i < 60; i++) { const q = L.easy(); assert.ok(q.answer <= 10 && q.op !== 'x' && !['2+2', '1+1'].includes(q.key) && q.why === 'easy' && !q.type, q.key); } }
{ const d = { rest: { day: '2026-01-05', at: 3, pieces: 4, gift: true } }; assert.deepEqual([payBack(d, '2026-01-05'), payBack(d, '2026-01-06'), payBack(d, '2026-01-07')], [0, BACK, 0]); }
console.log('energy: all checks passed');

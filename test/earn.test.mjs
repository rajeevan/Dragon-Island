import assert from 'node:assert/strict';
import { payPath, payPiece, payReview, payStop, taken } from '../src/earn.js';
const player = (x = {}) => ({ done: 0, earned: null, ...x }), stop = (d, i) => { let n = 0; for (let k = 0; k < 8; k++) n += payPiece(d, i, k); return n + payStop(d, i); };
{ // A stop pays once, and more on later islands.
  const d = player(); assert.equal(stop(d, 0), 13); assert.equal(stop(d, 0), 0); assert.equal(stop(d, 53), 52); assert.equal(stop(d, 53), 0); }
{ // Leaving halfway and starting again pays only the pieces that are new.
  const d = player(); for (let k = 0; k < 5; k++) payPiece(d, 2, k); assert.equal(stop(d, 2), 3 + 5); }
{ // Skipping ahead leaves the skipped stops unpaid.
  const d = player(); stop(d, 10); d.done = 11; assert.equal(stop(d, 4), 13); }
{ const d = player(); assert.equal(payPath(d, 3, 7), 1); assert.equal(payPath(d, 3, 7), 0); assert.equal(payPath(d, 3, 8), 1); assert.equal(taken(d, 3, 6), false); assert.equal(taken(d, 4, 7), false); }
{ // Older saves were already paid for what they finished.
  const d = player({ done: 7 }); assert.equal(stop(d, 6), 0); assert.equal(payPath(d, 6, 0), 0); assert.equal(stop(d, 7), 26); const e = JSON.parse(JSON.stringify(d)); assert.equal(stop(e, 7), 0); assert.equal(payPath(e, 6, 3), 0); }
{ // A sum with more than two wrong picks pays nothing, now or when it is played again. The rest of the stop still pays.
  const d = player(); assert.deepEqual([payPiece(d, 0, 0, 2), payPiece(d, 0, 1, 3), payPiece(d, 0, 1), payPiece(d, 0, 2)], [1, 0, 0, 1]); assert.deepEqual([payReview(d, 'x', false, 3), payReview(d, 'x', false, 2)], [0, 1]); }
{ // Reviews: a daily limit, a new day, and the switch for parents.
  const d = player(), day = (k) => { let n = 0; for (let i = 0; i < 20; i++) n += payReview(d, k); return n + payReview(d, k, true) + payReview(d, k, true); };
  assert.equal(day('2026-12-25'), 11); assert.equal(day('2026-12-25'), 0); assert.equal(day('2026-12-26'), 11); d.reviewPays = false; assert.equal(day('2026-12-27'), 0); }
console.log('earning: all checks passed');

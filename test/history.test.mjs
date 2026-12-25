import assert from 'node:assert/strict';
import { History, pattern } from '../src/history.js';
const DAY = 864e5;
assert.equal(pattern('+', 47, 36, 73), 'carry'); assert.equal(pattern('-', 83, 47, 46), 'carry'); assert.equal(pattern('+', 30, 40, 80), 'tens');
assert.equal(pattern('x', 7, 8, 48), 'row'); assert.equal(pattern('x', 7, 8, 63), 'row'); assert.equal(pattern('x', 3, 4, 7), 'plus');
assert.equal(pattern('-', 9, 4, 13), 'sign'); assert.equal(pattern('+', 9, 4, 5), 'sign'); assert.equal(pattern('+', 5, 3, 7), 'one'); assert.equal(pattern('+', 20, 4, 42), 'swap');

const c = { t: new Date(2026, 0, 5, 10).getTime() }, H = new History({}, () => c.t), q = (key, skill, op, a, b) => ({ key, skill, op, a, b });
H.played(300); H.answer(q('7x8', 'x8', 'x', 7, 8), { tries: 2, helped: false, ms: 9000, given: [48] });
H.answer(q('2x8', 'x8', 'x', 2, 8), { tries: 1, helped: false, ms: 4000, waited: 3 });
assert.deepEqual(H.overview(), { days: 1, week: 1, minutes: 5, solved: 2, right: 0.5, idle: 0 });
assert.equal(H.trend().weekly, false); assert.equal(H.trend().points[0].right, 50); assert.equal(H.trend().points[0].sec, 4);
assert.deepEqual(H.memory([1, 3]), [{ days: 1, kept: 0, asked: 0 }, { days: 3, kept: 1, asked: 1 }]);
assert.deepEqual(H.mistakes()[0].given, [48]); assert.deepEqual(H.patterns(), [{ id: 'row', n: 1 }]);
c.t += 21 * DAY; H.answer(q('7x8', 'x8', 'x', 7, 8), { tries: 1, helped: false, ms: 3000 });
assert.equal(H.trend().weekly, true); assert.equal(H.trend().points.length, 2); assert.equal(H.trend('x3').points.length, 0); assert.equal(H.overview().week, 1);
for (let i = 0; i < 450; i++) { c.t += DAY; H.played(30); } assert.ok(Object.keys(H.data.days).length <= 401); // the diary does not grow for ever
JSON.parse(JSON.stringify(H.data));
console.log('history: all checks passed');

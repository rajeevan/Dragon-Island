import assert from 'node:assert/strict';
import { SKILLS } from '../src/learn.js';
import { jumps, range } from '../src/line.js';
for (const { op, facts } of SKILLS) if (op !== 'x' && op !== 't') for (const [a, b] of facts) {
  const end = op === '+' ? a + b : a - b, [lo, hi, every] = range(op, a, b), name = `${a} ${op} ${b}`;
  assert.ok(lo <= Math.min(a, end) && hi >= Math.max(a, end) && lo >= 0 && lo % every === 0 && hi % every === 0, name);
  for (let m = 0; m <= b; m++) { let at = a; for (const [p, q] of jumps(op, a, b, m)) { assert.equal(p, at, name); assert.ok(Math.abs(q - p) <= 10); at = q; } assert.equal(Math.abs(at - a), m, name); }
}
assert.deepEqual(jumps('+', 48, 12, 12), [[48, 58], [58, 60]]); assert.deepEqual(jumps('-', 13, 5, 5), [[13, 10], [10, 8]]); assert.deepEqual(range('+', 8, 5), [0, 20, 5]);
console.log('number line: all checks passed');

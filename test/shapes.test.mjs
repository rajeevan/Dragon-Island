import assert from 'node:assert/strict';
import { K, canon, canonM, cratePuzzle, ext, fillPuzzle, flip, key, keyPuzzle, levelFor, mine, mirrorPuzzle, mirrored, norm, rot, slideHint, slidePuzzle, snap, turnN, SOLVED, SLIDE_NEXT } from '../src/shapelogic.js';
import { makeRng } from '../src/util.js';

const random = makeRng(5);
const linked = (cs) => { const set = new Set(cs.map(K)), seen = new Set([K(cs[0])]), todo = [cs[0]]; while (todo.length) { const [x, y] = todo.pop(); for (const c of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) if (set.has(K(c)) && !seen.has(K(c))) { seen.add(K(c)); todo.push(c); } } return seen.size === cs.length; };
assert.equal(key(turnN([[0, 0], [1, 0], [2, 0], [2, 1]], 4)), key([[0, 0], [1, 0], [2, 0], [2, 1]]), 'four turns are the whole way round');
assert.equal(key(rot([[0, 0], [1, 0]])), key([[0, 0], [0, 1]]));
assert.notEqual(canon([[0, 0], [1, 0], [2, 0], [2, 1]]), canon(flip([[0, 0], [1, 0], [2, 0], [2, 1]])), 'an L is not its mirror image');

for (const level of [0, 1, 2]) for (let i = 0; i < 300; i++) {
  // Fill the hole: the pieces cover the hole exactly, each hangs together, and putting each at home fits.
  const f = fillPuzzle(level, random), cells = f.pieces.flatMap((p) => p.sol.map(([x, y]) => [x + p.home[0], y + p.home[1]]));
  assert.equal(cells.length, f.hole.length); assert.deepEqual(new Set(cells.map(K)), new Set(f.hole.map(K)));
  f.pieces.forEach((p) => { assert.ok(linked(p.sol)); assert.ok(Math.max(...ext(p.sol)) <= 4); });
  assert.equal(f.pieces.length, [2, 3, 4][level]);
  if (level) assert.ok(f.pieces.some((p) => key(turnN(p.sol, p.turns)) !== key(p.sol)) || f.pieces.every((p) => key(rot(p.sol)) === key(p.sol)), 'something needs turning');
  const taken = []; for (const p of f.pieces) { const at = snap(f.hole, taken, p.sol, p.home[0] + 0.45, p.home[1] - 0.4); assert.ok(at, 'a stone dropped a little off still goes in'); p.sol.forEach(([x, y]) => taken.push([x + at[0], y + at[1]])); }
  // Which key: exactly one key is the hole turned, and no two keys look the same.
  const k = keyPuzzle(level, random), right = k.keys.filter((x) => x.right);
  assert.equal(k.keys.length, 4); assert.equal(right.length, 1); assert.equal(canon(right[0].shape), canon(k.hole)); assert.equal(key(turnN(right[0].shape, (4 - right[0].turns) % 4)), key(k.hole));
  assert.equal(new Set(k.keys.map((x) => key(x.shape))).size, 4); k.keys.filter((x) => !x.right).forEach((x) => assert.notEqual(canon(x.shape), canon(k.hole)));
  if (level) assert.ok(k.keys.some((x) => !x.right && canon(x.shape) === canon(flip(k.hole))), 'a mirror image is among the keys');
  // Mirror stones: the wanted places are the mirror image, on the child's side.
  const m = mirrorPuzzle(level, random);
  assert.ok(m.want.every((w) => mine(m, w)) && m.given.every((g) => !mine(m, g)));
  m.want.forEach((w, n) => { const g = m.given[n]; if (m.across) assert.ok(w[0] === g[0] && w[1] + g[1] === 2 * m.line - 1); else assert.ok(w[1] === g[1] && w[0] + g[0] === 2 * m.line - 1); });
  assert.ok(mirrored(m, [...m.want].reverse())); assert.ok(!mirrored(m, m.want.slice(1)));
  // The floor picture can be put right, and the hint leads there.
  let a = slidePuzzle(level, random); assert.notEqual(a.join(''), SOLVED);
  for (let n = 0; n < 40 && a.join('') !== SOLVED; n++) { const t = slideHint(a), at = a.indexOf(t), gap = a.indexOf(8); assert.ok(SLIDE_NEXT[gap].includes(at)); a = [...a]; [a[at], a[gap]] = [a[gap], a[at]]; }
  assert.equal(a.join(''), SOLVED); assert.equal(slideHint(a), -1);
  // Count the crates: never higher at the front, and the answer is among four different numbers.
  const c = cratePuzzle(level, random);
  c.h.forEach((row, y) => row.forEach((n, x) => { if (x) assert.ok(n <= row[x - 1]); if (y) assert.ok(n <= c.h[y - 1][x]); }));
  assert.equal(c.n, c.h.flat().reduce((s, n) => s + n, 0)); assert.ok(c.choices.includes(c.n)); assert.equal(new Set(c.choices).size, 4); assert.ok(c.choices.every((n) => n > 0));
}
assert.equal(snap([[0, 0], [1, 0]], [], [[0, 0], [1, 0]], 3, 3), null, 'far away is not in the hole');
assert.deepEqual(norm([[2, 3], [3, 3]]), [[0, 0], [1, 0]]);
assert.equal(canonM([[0, 0], [1, 0], [2, 0], [2, 1]]), canonM(flip([[0, 0], [1, 0], [2, 0], [2, 1]])));
assert.deepEqual([0, 1, 2, 5].map(levelFor), [0, 1, 2, 2]);
console.log('shape island: all checks passed');

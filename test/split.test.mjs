import assert from 'node:assert/strict';
import { SKILLS } from '../src/learn.js';
import { options, split } from '../src/split.js';
import { scene } from '../src/steps.js';
const calc = { '+': (a, b) => a + b, '-': (a, b) => a - b, x: (a, b) => a * b }; let n = 0;
for (const s of SKILLS.filter((s) => ['sum', 'table'].includes(s.kind))) for (const [a, b] of s.facts) {
  const w = split(s.op, a, b); if (!w) continue; n++;
  const name = `${a} ${s.op} ${b}`; if (s.op === 'x') { assert.ok(w.near === 5 || w.near === 10); assert.ok(w.rest <= 2, `${name} starts close by`); assert.equal(w.steps.length, 2); } else { assert.equal(w.parts[0] + w.parts[1], w.of, name); assert.ok(w.parts.every((p) => p > 0), name); assert.equal(w.steps.length, 3); }
  for (const t of w.steps) { assert.equal(calc[t.op](t.a, t.b), t.c, name); assert.ok(t.c >= 0 && t.c <= 100); const o = options(t); assert.equal(new Set(o).size, 4, `${name}: ${o}`); assert.ok(o.includes(t.want) && o.every((x) => x >= 0)); }
  assert.equal(w.steps.at(-1).want, calc[s.op](a, b), `${name} ends at the answer`);
}
const way = (op, a, b) => split(op, a, b)?.steps.map((t) => `${t.a}${t.op}${t.b}=${t.c}`);
assert.deepEqual(way('+', 48, 12), ['10+2=12', '48+10=58', '58+2=60']); assert.deepEqual(way('-', 60, 12), ['10+2=12', '60-10=50', '50-2=48']);
assert.deepEqual(way('x', 7, 8), ['5x8=40', '40+16=56']); assert.deepEqual(way('x', 9, 8), ['10x8=80', '80-8=72']); assert.deepEqual(way('x', 4, 6), ['5x6=30', '30-6=24']); assert.deepEqual(way('+', 8, 5), ['8+2=10', '2+3=5', '10+3=13']); assert.deepEqual(way('-', 13, 5), ['13-3=10', '3+2=5', '10-2=8']);
for (const [op, a, b] of [['+', 3, 4], ['+', 40, 30], ['-', 9, 5], ['x', 2, 8], ['x', 10, 7], ['x', 4, 10], ['+', 43, 5]]) assert.equal(split(op, a, b), null, `${a} ${op} ${b} needs no splitting`);
// The moving picture: every step of every sum has one open place that fills with the right number, and nothing leaves the picture.
for (const s of SKILLS.filter((s) => ['sum', 'table'].includes(s.kind))) for (const [a, b] of s.facts) {
  const w = split(s.op, a, b); if (!w) continue; const q = { op: s.op, a, b, split: w }, name = `${a} ${s.op} ${b}`;
  for (let i = -1; i < w.steps.length; i++) for (const got of i < 0 ? [false] : [false, true]) {
    const all = Object.values(scene(q, i, got)), html = all.map((e) => e[4]).join(''); assert.ok(!/NaN|undefined|null/.test(html + all.map((e) => e.slice(0, 4)).join()), name);
    assert.ok(all.every(([x, y]) => x >= 0 && x <= 326 && y >= 0 && y <= 170), name); if (i >= 0) { assert.equal(/class="slot"/.test(html), !got, name); if (got) assert.ok(html.includes(`>${w.steps[i].want}</text>`), name); }
  }
}
assert.ok(n > 200); console.log('splitting: all checks passed');

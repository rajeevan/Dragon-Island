import assert from 'node:assert/strict';
import { ASKS, CROWN_ASKS, LAYOUT, ROADS, medalOf } from '../src/challenge.js';
import { payExtra } from '../src/earn.js';
import { LANG } from '../src/lang.js';
import { LANDS } from '../src/lands.js';
import { Learner } from '../src/learn.js';
import { LESSONS, PER_ISLAND } from '../src/lessons.js';
import { pack, unpack } from '../src/move.js';
import { upgrade } from '../src/route.js';
import { makeRng } from '../src/util.js';

// Every island has its big dragon on Challenge Island, once, and the arenas lie apart and on the island.
const isles = ROADS.flatMap((r) => r.forks.flatMap((f) => f.isles)).sort((a, b) => a - b);
assert.deepEqual(isles, LANDS.map((_, i) => i));
const { arenas, radius } = LAYOUT; assert.equal(arenas.length, LANDS.length);
for (const [i, a] of arenas.entries()) {
  assert.ok(Math.hypot(...a) + radius < 156, `arena ${i} stays inside the shore`);
  for (const [j, b] of arenas.entries()) if (j > i) assert.ok(Math.hypot(a[0] - b[0], a[1] - b[1]) > radius * 2 + 20, `arenas ${i} and ${j} are apart`);
}
// Medals: all right is gold, half or more is silver, less is bronze. The crown dragon allows one slip for gold.
assert.deepEqual([5, 4, 3, 2, 0].map((n) => medalOf(n, ASKS)), [0, 1, 1, 2, 2]);
assert.deepEqual([8, 7, 6, 4, 3].map((n) => medalOf(n, CROWN_ASKS)), [0, 0, 1, 1, 2]);
// The words are there in every language, one kind of sums for every island and a name for every road.
for (const [id, l] of Object.entries(LANG)) { assert.equal(l.clKinds.length, LANDS.length, id); assert.equal(l.clRoads.length, ROADS.length * 3, id); for (const k of Object.keys(LANG.en).filter((k) => k.startsWith('cl'))) assert.ok(l[k], `${id} ${k}`); }

// The big dragons ask the hardest sums the child has met, and every second one with a missing number. On Mystery Island all of them.
const L = new Learner({}, { random: makeRng(3) });
for (let land = 0; land < LANDS.length; land++) {
  const lessons = LESSONS.slice(land * PER_ISLAND, (land + 1) * PER_ISLAND);
  for (let round = 0; round < 20; round++) {
    const qs = L.mix(lessons, ASKS, false, true); assert.equal(qs.length, ASKS);
    for (const [k, q] of qs.entries()) {
      const plain = !q.pic && q.tale === undefined && ['+', '-', 'x'].includes(q.op), only = lessons[k % lessons.length].forms?.every((f) => f === 'missing');
      if (plain && (k % 2 || only)) { assert.equal(q.form, 'missing', `${land} ${q.key}`); assert.equal(q.want, q.b); }
      if (q.form === 'missing') assert.ok(L.choices(q).includes(q.want));
    }
    const warm = L.mix(lessons, 3, true); assert.equal(warm.length, 3); assert.ok(warm.every((q) => q.form !== 'missing' || q.why === 'quiz'));
  }
}
{ // What the child has met counts: the hardest of those come first.
  const M = new Learner({}, { random: makeRng(9) }), lesson = { skill: 'add20' }; for (let i = 0; i < 30; i++) { const q = M.next('add20', lesson); M.solved(q, { tries: 1, helped: false, ms: 2000 }); }
  const met = Object.keys(M.data.facts); for (const q of M.mix([lesson], 5, false, true)) assert.ok(met.includes(q.key), q.key);
}

// The medals of Challenge Island move with the player, and what was paid stays paid.
{ const d = { version: 1, route: 5, done: 60, hearts: 50, challenge: { best: { 0: 5, 3: 2 }, crown: 7, seen: true }, shapes: { runs: 2 }, earned: { stops: {}, path: {}, review: null } };
  assert.equal(payExtra(d, 'c0', 0), 5); assert.equal(payExtra(d, 'c0', 0), 0, 'a medal pays once'); payExtra(d, 'crown', LANDS.length - 1); payExtra(d, 'shapes', 1);
  const { player } = unpack(pack(d)); assert.deepEqual(player.challenge, d.challenge); assert.deepEqual(player.shapes, { runs: 2 }); assert.deepEqual(player.earned.extra, { c0: 1, crown: 1, shapes: 1 });
  const bad = unpack(pack({ ...d, challenge: { best: { 0: 99, x: 3, 400: 1 }, crown: -4 } })).player; assert.deepEqual(bad.challenge, { best: { 0: 5 }, crown: 0 });
}
// An older save is renumbered: its medals stay with the same island.
{ const old = upgrade({ version: 1, route: 4, done: 84, challenge: { best: { 13: 4 } } }); assert.deepEqual(old.challenge.best, { 17: 4 }); }
console.log('challenge island: all checks passed');

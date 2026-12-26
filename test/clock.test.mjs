import assert from 'node:assert/strict';
import { CLOCK_SKILLS, addMinutes, clockChoices, clockSvg, formatTime } from '../src/clock.js';
import { LANG } from '../src/lang.js';
import { LANDS } from '../src/lands.js';
import { Learner } from '../src/learn.js';
import { CLOCKS_FROM, LESSONS, PER_ISLAND, SUMS, before } from '../src/lessons.js';

assert.equal(formatTime(0), '12:00');
assert.equal(formatTime(90), '1:30');
assert.equal(formatTime(715), '11:55');
assert.equal(addMinutes(690, 30), 0); // 11:30 + 30 min = 12:00
assert.equal(addMinutes(660, 120), 60); // 11:00 + 2 hours = 1:00

for (const s of CLOCK_SKILLS) {
  for (const [a, b] of s.facts) {
    const answer = addMinutes(a, b);
    const c = clockChoices({ a, b, answer });
    assert.equal(new Set(c).size, 4, `${s.id} ${a}t${b}: ${c}`);
    assert.ok(c.includes(answer), `${s.id} ${a}t${b} missing ${answer}`);
    assert.ok(c.every((n) => n >= 0 && n < 720), `${s.id} ${a}t${b}: ${c}`);
  }
}

const plain = clockSvg(210, { add: 30, showHelp: false, showTarget: false });
assert.ok(plain.includes('3:30') && !plain.includes('dasharray'));
const help = clockSvg(210, { add: 30, showHelp: true, showTarget: true });
assert.ok(help.includes('dasharray') && help.includes('>00<') && help.includes('>30<'));
const hiddenTarget = clockSvg(210, { add: 30, showHelp: true, showTarget: false });
assert.ok(hiddenTarget.includes('>00<') && !hiddenTarget.includes('dasharray'));

assert.equal(LANDS.length, LESSONS.length / PER_ISLAND);
for (const l of Object.values(LANG)) {
  assert.equal(l.lands.length, LANDS.length);
  assert.equal(l.gift.length, LANDS.length);
  assert.equal(l.stops.length, LESSONS.length);
  assert.equal(l.intro.length, LESSONS.length);
  assert.equal(l.outro.length, LESSONS.length);
  for (const s of CLOCK_SKILLS) assert.ok(l.skills[s.id], s.id);
  assert.ok(l.clockAfter.includes('{delta}') && !l.clockAfter.includes('{start}'), 'clockAfter must not reveal start time');
}
{ // Clock Island stops stay on analog clock questions even when older non-clock facts are due.
  const L = new Learner({ facts: { '1+2': { box: 1, due: 0, n: 1, miss: 0 }, '210t30': { box: 1, due: 0, n: 1, miss: 0 } } });
  L.begin(LESSONS[CLOCKS_FROM], SUMS, before(CLOCKS_FROM));
  const ops = Array.from({ length: SUMS }, () => { const q = L.next(LESSONS[CLOCKS_FROM].skill); L.solved(q, { tries: 1, ms: 2000 }); return q.op; });
  assert.ok(ops.every((op) => op === 't'), JSON.stringify(ops));
}
console.log('clock: all checks passed');

import assert from 'node:assert/strict';
import { LESSONS, shoots } from '../src/lessons.js';
import { TARGETS, puzzle, solution, worth } from '../src/puzzle.js';
let n = 0;
LESSONS.forEach((lesson, stop) => { if (shoots(stop)) for (const slots of [1, 2]) for (let i = 0; i < 300; i++) {
  const p = puzzle(lesson, () => slots === 2), name = `stop ${stop}: ${JSON.stringify(p)}`, way = solution(p); n++;
  assert.equal(p.slots, slots); assert.equal(p.numbers.length, TARGETS, name); assert.ok(p.numbers.every((x) => Number.isInteger(x) && x > 0 && x < 100), name); assert.ok(p.goal > 0 && p.goal <= 100, name);
  assert.ok(way?.length === slots, `${name} can be solved`); assert.equal(worth(p, way.map((k) => p.numbers[k])), p.goal, name); assert.ok(solution(p, [way.at(-1)]).includes(way.at(-1)));
  assert.equal(p.start, p.lead.length ? worth({ op: p.op, start: null }, p.lead) : null, name);
  if (slots === 1) { assert.ok(p.lead.length, `${name} has a number filled in`); assert.equal(p.numbers.filter((x) => worth(p, [x]) === p.goal).length, 1, `${name} has one answer`); assert.equal(solution(p, [(way[0] + 1) % TARGETS]), null); }
  else assert.ok(new Set(p.numbers).size >= TARGETS - 1, `${name} has different numbers`);
} });
assert.equal(puzzle(LESSONS[1]).slots, 1, 'one number unless told otherwise');
assert.equal(solution({ op: '+', start: null, slots: 2, goal: 14, numbers: [8, 6, 1, 2, 3, 4] }, [2]), null);
assert.equal(worth({ op: '-', start: 83 }, [40, 7]), 36); assert.equal(worth({ op: 'x', start: null }, [6, 4]), 24);
assert.ok(n === 18000); console.log('bow and arrow: all checks passed');

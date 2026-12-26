import assert from 'node:assert/strict';
import { LESSONS, shoots } from '../src/lessons.js';
import { TARGETS, puzzle, solution, worth } from '../src/puzzle.js';
let n = 0;
LESSONS.forEach((lesson, stop) => { if (shoots(stop)) for (let i = 0; i < 300; i++) {
  const p = puzzle(lesson), name = `stop ${stop}: ${JSON.stringify(p)}`, way = solution(p); n++;
  assert.equal(p.numbers.length, TARGETS, name); assert.ok(p.numbers.every((x) => Number.isInteger(x) && x > 0 && x < 100), name); assert.ok(p.goal > 0 && p.goal <= 100, name);
  assert.ok(way, `${name} can be solved`); assert.equal(worth(p, way.map((k) => p.numbers[k])), p.goal, name);
  assert.ok(new Set(p.numbers).size >= TARGETS - 1, `${name} has different numbers`); assert.deepEqual(solution(p, [way[1]]).includes(way[1]), true);
} });
assert.equal(solution({ op: '+', start: null, goal: 14, numbers: [8, 6, 1, 2, 3, 4] }, [2]), null);
assert.equal(worth({ op: '-', start: 83 }, [40, 7]), 36); assert.equal(worth({ op: 'x', start: null }, [6, 4]), 24);
assert.ok(n === 6300); console.log('bow and arrow: all checks passed');

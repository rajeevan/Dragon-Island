import assert from 'node:assert/strict';
import { payExtra } from '../src/earn.js';
import { History, pattern } from '../src/history.js';
import { LANG, setLanguage } from '../src/lang.js';
import { Learner, SKILLS } from '../src/learn.js';
import { ASKS, MEASURE_SKILLS, MOST, OPS, TALES, answerOf, money, sizes, up, weighings } from '../src/measures.js';
import { paper, paperSums } from '../src/paper.js';
import { factText } from '../src/report.js';
import { mondayKey, weekHtml, weekOf, weekReady } from '../src/week.js';
globalThis.document = { documentElement: {} };
const add = (l) => l.reduce((x, y) => x + y, 0);
{ // Whole amounts only, coins add up, and the child can always build the answer with the pieces there are.
  for (const s of MEASURE_SKILLS) for (const [a, b] of s.facts) { assert.ok(Number.isInteger(a) && Number.isInteger(b)); assert.ok(Number.isInteger(answerOf(s.op, a, b)));
    const pieces = ASKS[s.op].build; if (pieces) { let left = a, n = 0; for (const p of [...pieces].reverse()) while (left >= p) { left -= p; n++; } assert.equal(left, 0); assert.ok(n <= MOST, `${a}${s.op}`); } }
  for (let a = 1; a <= 100; a++) for (let v = 0; v < 3; v++) assert.equal(add(money(a, v)), a); for (let a = 1; a < 100; a++) assert.equal(add(up(a, 100)), 100 - a); }
{ // Comparing: the answer is the only longest, shortest, heaviest or lightest one.
  for (let a = 0; a < 12; a++) { const l = sizes(a); assert.equal(new Set(l).size, 3); assert.equal(l[answerOf('w', a, 0)], Math.max(...l)); assert.equal(l[answerOf('w', a, 3)], Math.min(...l));
    const w = weighings(a), [heavy, light] = [answerOf('o', a, 0), answerOf('o', a, 1)]; assert.notEqual(heavy, light); assert.ok(w.every(([, x]) => x !== heavy)); assert.ok(w.every(([x]) => x !== light)); } }
{ // Every language has a question for every sign and as many stories; every number of a story is in it once.
  for (const [id, l] of Object.entries(LANG)) { setLanguage(id); for (const op of Object.keys(ASKS)) if (ASKS[op].kind !== 'story') { assert.ok(l.asks[op], `${id} ${op}`); assert.ok(l.facts[op]); } for (const op of ['+', '-', 'x']) { assert.equal(l.tales[op].length, TALES); for (const x of l.tales[op]) { assert.equal(x.split('{a}').length, 2, x); assert.equal(x.split('{b}').length, 2, x); } }
    for (const s of SKILLS) { assert.ok(l.skills[s.id] || s.kind === 'table', s.id); assert.doesNotMatch(factText({ op: s.op, a: s.facts[0][0], b: s.facts[0][1] }), /[{}]|undefined/); } } setLanguage('en'); }
{ // Mistakes with pictures are named after the plus or minus behind them.
  assert.equal(pattern('u', 12, 9, 3), 'sign'); assert.equal(pattern('c', 12, 0, 13), 'one'); assert.equal(pattern('w', 3, 0, 1), 'other'); assert.equal(pattern('n', 43, 6, 47), 'carry' && pattern('-', 43, 6, 47)); for (const op of OPS) assert.ok(pattern(op, 9, 1, 2)); }
{ // A boss and a side quest pay once.
  const d = { done: 0 }; assert.ok(payExtra(d, 'b0', 0) > 0); assert.equal(payExtra(d, 'b0', 0), 0); assert.ok(payExtra(d, 'q0', 0) > 0); assert.ok(payExtra(d, 'b13', 13) > payExtra({ done: 0 }, 'b0', 0)); }
{ // The week runs from Monday to Sunday, and is compared with the one before it.
  const at = (s) => new Date(`${s}T15:00`).getTime(); assert.equal(mondayKey(at('2026-12-27')), '2026-12-21'); assert.equal(mondayKey(at('2026-12-28')), '2026-12-28'); assert.equal(mondayKey(at('2026-12-28'), 1), '2026-12-21');
  let now = at('2026-12-15'); const history = new History({}, () => now), play = (skill, n, right, ms) => { for (let i = 0; i < n; i++) history.answer({ key: `${i + 1}+3`, op: '+', a: i + 1, b: 3, skill }, { tries: i < right ? 1 : 2, ms, helped: false, given: i < right ? [] : [1] }); history.played(120); };
  play('add10', 10, 5, 6000); play('sub10', 10, 10, 9000); now = at('2026-12-22'); play('add10', 10, 9, 6000); play('sub10', 10, 10, 4000); play('add20', 10, 4, 5000);
  const game = { history, save: { data: { boss: { 0: '2026-12-23' }, quests: { 1: { s: 30, day: '2026-12-24' }, 2: { s: 30, day: '2026-12-10' } }, week: null } } }; assert.equal(weekReady(game), true, 'the week before had play'); now = at('2026-12-29'); assert.equal(weekReady(game), true);
  const w = weekOf(game, 1); assert.deepEqual([w.from, w.to, w.days, w.n], ['2026-12-21', '2026-12-27', 1, 30]); assert.deepEqual(w.better.map((x) => [x.id, x.kind]), [['add10', 'weekUp'], ['sub10', 'weekFaster']]); assert.deepEqual([w.fresh, w.hard.map((x) => x.id), w.medals, w.quests], [['add20'], ['add20'], [0], [1]]);
  assert.equal(weekOf(game, 0).n, 0); assert.match(weekHtml(game), /50% to 90%/); assert.doesNotMatch(weekHtml(game), /\{|undefined|NaN/); game.save.data.week = '2026-12-28'; assert.equal(weekReady(game), false); assert.match(weekHtml({ history: new History({}), save: { data: {} } }), /No play/); }
{ // The worksheet starts with what is hardest, is filled up with the same kind, and has every answer.
  const history = new History({}), L = new Learner({}); assert.deepEqual(paperSums(history, L), { hard: [], more: [] });
  for (let i = 0; i < 12; i++) { const q = L.next(['both+', 'x7', 'tale1']), wrong = i < 3; L.solved(q, { tries: wrong ? 2 : 1, ms: 3000 }); if (wrong) history.answer(q, { tries: 2, ms: 3000, given: [5], helped: false }); }
  const { hard, more } = paperSums(history, L), all = [...hard, ...more], kinds = new Set(hard.map((q) => q.skill)); assert.ok(hard.length >= 2 && hard.length <= 3); assert.equal(all.length, 20); assert.equal(new Set(all.map((q) => q.key)).size, 20); const first = more.findIndex((q) => !kinds.has(q.skill)); assert.ok(first === -1 || more.slice(first).every((q) => !kinds.has(q.skill)), 'the same kinds come first');
  const html = paper(all, { name: 'Mia', dragon: 'Pip' }); assert.equal(html.split('<li').length - 1, 40); assert.doesNotMatch(html, /\{\w+\}<|undefined|NaN/); }
console.log('money, measuring, weight, stories and the parents\' pages: all checks passed');

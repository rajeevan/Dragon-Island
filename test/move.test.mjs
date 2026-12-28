import assert from 'node:assert/strict';
import { payExtra, payPiece, payStop } from '../src/earn.js';
import { History } from '../src/history.js';
import { Learner } from '../src/learn.js';
import { LESSONS } from '../src/lessons.js';
import { pack, unpack } from '../src/move.js';
import { Save } from '../src/save.js';
import { buy, wear } from '../src/wardrobe.js';
const device = () => ({ data: null, old: null, read() { return this.data; }, write(d) { this.data = structuredClone(d); }, readBefore() { return this.old; }, writeBefore(d) { this.old = structuredClone(d); } });
// A player with some real play behind them, in every skill.
const a = new Save(device(), []), d = a.data; Object.assign(d, { player: 'Zoë 😀', name: 'Pip', color: 'rose', lang: 'nl', hearts: 300, done: 9 }); buy(d, 'cap'); wear(d, 'cap', 'cap'); wear(d, 'hat', null); wear(d, 'look', 'boy');
const learner = new Learner(d.learn), history = new History(d.history);
for (const l of LESSONS) for (let i = 0; i < 6; i++) { const q = learner.next(l.skill, l), given = i % 3 ? [] : [q.answer + 1]; learner.solved(q, { tries: given.length + 1, helped: false, ms: 2100 }); history.answer(q, { tries: given.length + 1, helped: false, ms: 2100, given, waited: i % 2 ? 3 : 0 }); }
history.played(61.5); payPiece(d, 9, 0); payStop(d, 3); payExtra(d, 'b0', 0); d.boss[0] = '2026-12-20'; d.quests[0] = { s: 41, day: '2026-12-21', was: 50 }; d.week = '2026-12-21'; a.write();
{ // Everything arrives, also after mail programs broke the lines.
  const got = unpack(`Hello!\n${pack(d).replace(/(.{70})/g, '$1\r\n')}`); assert.deepEqual(got.player, JSON.parse(JSON.stringify(d))); }
{ // Damaged, foreign and newer texts are refused.
  const s = pack(d); for (const bad of ['', 'hello', s.slice(0, -40), s.replace(/.$/, ''), `${s.slice(0, 60)}${s[60] === 'A' ? 'B' : 'A'}${s.slice(61)}`, pack(null), pack([]), pack({ hearts: 5 })]) assert.equal(unpack(bad).error, 'bad', bad.slice(0, 20));
  assert.equal(unpack(pack({ version: 2 })).error, 'newer'); assert.equal(unpack('DRAGON2:abc:AAAA').error, 'newer'); }
{ // Values that make no sense, or try to slip something in, do not come through.
  const evil = '<img src=x onerror=alert(1)>', { player: p } = unpack(pack({ version: 1, done: 900, hearts: -4, spent: 50, color: evil, name: 7, lang: evil, owned: ['cap', evil, 'constructor'], wears: { cap: evil, hat: 'cap', evil: 'cap', neck: null }, earned: { stops: { 0: 'x', 80: 1 } }, learn: { facts: { [evil]: {}, '3+4': { box: 'a' } }, levels: { [evil]: 1, add10: 5 } }, boss: { 1: evil, [evil]: '2026-12-01' }, quests: { 1: { s: evil, day: evil } }, week: evil, history: { days: { [evil]: {}, '2026-12-01': { sec: evil, skills: { [evil]: {}, x7: { n: evil } } } }, misses: { '3+4': { op: evil }, '4+4': { op: '+', a: evil, b: 4, given: { [evil]: 1 } } }, memory: { [evil]: {} } } }));
  assert.ok(!JSON.stringify(p).includes('<')); assert.deepEqual([p.done, p.hearts, p.spent, p.color, p.name, p.owned, p.wears], [90, 0, 0, 'ember', 'Pip', ['cap'], { neck: null }]); assert.equal(p.learn.levels.add10, 1); new History(p.history).overview(); }
{ // Loading sets the player who was here aside, and undoing brings them back.
  const b = new Save(device(), []); Object.assign(b.data, { player: 'Sam', done: 2 }); b.write(); b.replace(unpack(pack(d)).player); assert.equal(b.device.data.player, 'Zoë 😀'); assert.equal(b.data.id, d.id); b.replace(b.before); assert.equal(b.data.player, 'Sam'); assert.equal(b.before.player, 'Zoë 😀'); }
{ // Older saves, from before the wardrobe.
  const { player: p } = unpack(pack({ version: 1, done: 6, hearts: 80, name: 'Pip', player: 'Mia', color: 'ember', updated: 5 })); assert.equal(p.route, 5); assert.equal(payStop(p, 5), 0); }
{ // Clock facts, misses and slows survive pack/unpack.
  const c = { version: 1, route: 3, id: 'clocktest', updated: 1, hearts: 10, done: 55, name: 'Pip', color: 'ember', learn: { facts: { '210t30': { box: 1, due: 9, n: 1, miss: 0 } }, levels: { clk4: 0.4 } }, history: { misses: { '210t30': { op: 't', a: 210, b: 30, n: 1, given: { 270: 1 } } }, slows: { '660t120': { op: 't', a: 660, b: 120, n: 1, sec: 18 } } } };
  const { player: p } = unpack(pack(c));
  assert.ok(p.learn.facts['210t30']);
  assert.equal(p.history.misses['210t30'].op, 't');
  assert.equal(p.history.slows['660t120'].b, 120); }
console.log('moving: all checks passed');

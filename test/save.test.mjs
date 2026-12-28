import assert from 'node:assert/strict';
import { payStop } from '../src/earn.js';
import { Save } from '../src/save.js';
// A made-up device and server: any store with the same functions must work.
const device = (data = null) => ({ data, read() { return this.data; }, write(d) { this.data = structuredClone(d); } });
const server = (data = null, up = true) => ({ data, open: async () => up, async load() { return this.data; }, async save(d) { this.data = structuredClone(d); } });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
{ const d = device(), s = server(), save = new Save(d, [s]); assert.ok(save.data.id); await save.connect(() => assert.fail()); save.data.hearts = 3; save.write(); assert.equal(d.data.hearts, 3); await wait(2700); assert.equal(s.data.hearts, 3); assert.equal(s.data.id, d.data.id); }
{ // Newer progress elsewhere wins, older progress is replaced, and an unreachable server is no problem.
  const far = { version: 1, id: 'a', updated: 9, hearts: 50 }, d = device({ version: 1, id: 'a', updated: 5, hearts: 1 }), save = new Save(d, [server(far)]);
  await save.connect((x) => { save.data = x; return true; }); assert.equal(d.data.hearts, 50);
  const late = server({ ...far, updated: 1 }), s2 = new Save(device({ version: 1, id: 'a', updated: 5, hearts: 7 }), [server(null, false), { open: async () => { throw new Error('test: server is down'); } }, late]);
  const warn = console.warn; console.warn = () => {}; await s2.connect(() => assert.fail()); console.warn = warn; await wait(2700); assert.equal(late.data.hearts, 7); }
{ const s = new Save(device({ version: 1, updated: 5, hearts: 7, done: 6 }), []); assert.ok(s.data.id && s.data.history, 'saves from version 1.0 still load'); assert.equal(s.data.done, 6); assert.deepEqual([s.data.spent, s.data.owned, s.data.wears], [0, [], {}]); }
{ // Saves from when there were four islands get today's stop numbers, once, and keep what was earned.
  const old = (x) => new Save(device({ version: 1, updated: 5, hearts: 90, ...x }), []).data; assert.deepEqual([0, 3, 6, 8, 12, 18, 23, 24].map((done) => old({ done }).done), [0, 3, 6, 20, 24, 60, 89, 90]);
  const d = old({ done: 8, earned: { stops: { 0: 99, 6: 99, 7: 99, 8: 3 }, path: { 6: 5 }, review: null } }); assert.deepEqual(d.earned.stops, { 0: 99, 18: 99, 19: 99, 20: 3 }); assert.deepEqual(d.earned.path, { 18: 5 });
  assert.equal(payStop(d, 19), 0); assert.ok(payStop(d, 7) > 0, 'an island that was built in between still pays'); assert.equal(payStop(old({ done: 7 }), 18), 0);
  assert.deepEqual(new Save(device(structuredClone(d)), []).data.done, 20, 'only once');
  // Saves from when there were seven islands: the two that were added are open, and still pay.
  assert.deepEqual([0, 7, 12, 13, 24, 25, 42].map((done) => old({ route: 2, done }).done), [0, 7, 12, 19, 30, 55, 90]); const f = old({ route: 2, done: 13, earned: { stops: { 11: 99, 12: 99 }, path: { 12: 3 }, review: null } }); assert.deepEqual([f.earned.stops, f.earned.path, f.route], [{ 11: 99, 18: 99 }, { 18: 3 }, 5]); assert.ok(payStop(f, 12) > 0); assert.equal(payStop(f, 18), 0); }
{ // Saves from when there were ten islands: money, measuring, weight and stories were added.
  const old = (x) => new Save(device({ version: 1, updated: 5, route: 3, ...x }), []).data; assert.deepEqual([0, 36, 37, 48, 49, 54, 55, 60].map((done) => old({ done }).done), [0, 36, 55, 72, 85, 90, 97, 102]);
  const d = old({ done: 40, rest: { day: '2026-12-26', at: 39 }, earned: { stops: { 35: 99, 36: 99 }, path: {}, review: null } }); assert.equal(d.rest.at, 57); assert.deepEqual(d.earned.stops, { 35: 99, 54: 99 }); assert.ok(payStop(d, 42) > 0, 'Money Island is open and pays'); assert.deepEqual([d.boss, d.quests, d.week], [{}, {}, null]); }
{ // Saves from when there were fourteen islands: Odd and Even Caves, Mystery Island, Pattern Reef and Graph Garden were added.
  const old = (x) => new Save(device({ version: 1, updated: 5, route: 4, ...x }), []).data; assert.deepEqual([0, 36, 37, 42, 43, 48, 54, 60, 84].map((done) => old({ done }).done), [0, 36, 43, 48, 55, 60, 72, 78, 108]);
  const d = old({ done: 43, boss: { 6: 'x', 7: 'y' }, quests: { 13: { s: 9 } }, monsters: { 6: true }, earned: { stops: { 36: 99, 42: 99 }, path: {}, review: null, extra: { b6: 1, q13: 1 } } });
  assert.deepEqual([d.route, d.boss, d.quests, d.monsters, d.earned.stops, d.earned.extra], [5, { 7: 'x', 9: 'y' }, { 17: { s: 9 } }, { 7: true }, { 42: 99, 54: 99 }, { b7: 1, q17: 1 }]);
  assert.ok(payStop(d, 36) > 0, 'Odd and Even Caves are open and pay'); assert.ok(payStop(d, 48) > 0, 'so does Mystery Island'); assert.equal(payStop(d, 42), 0, 'Money Island was paid for'); }
console.log('saving: all checks passed');

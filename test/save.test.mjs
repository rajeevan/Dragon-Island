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
  const old = (x) => new Save(device({ version: 1, updated: 5, hearts: 90, ...x }), []).data; assert.deepEqual([0, 3, 6, 8, 12, 18, 23, 24].map((done) => old({ done }).done), [0, 3, 6, 14, 18, 30, 41, 42]);
  const d = old({ done: 8, earned: { stops: { 0: 99, 6: 99, 7: 99, 8: 3 }, path: { 6: 5 }, review: null } }); assert.deepEqual(d.earned.stops, { 0: 99, 12: 99, 13: 99, 14: 3 }); assert.deepEqual(d.earned.path, { 12: 5 });
  assert.equal(payStop(d, 13), 0); assert.ok(payStop(d, 7) > 0, 'an island that was built in between still pays'); assert.equal(payStop(old({ done: 7 }), 12), 0);
  assert.deepEqual(new Save(device(structuredClone(d)), []).data.done, 14, 'only once'); }
console.log('saving: all checks passed');

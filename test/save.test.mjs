import assert from 'node:assert/strict';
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
console.log('saving: all checks passed');

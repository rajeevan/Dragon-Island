// Runs the game's sync code against a real dragon-server. Not part of `npm test`, because it needs the server:
//   cd server && DATA_DIR=/tmp/dragon-e2e ORIGINS=http://localhost TRUST_CF=0 POW_BITS=10 PORT=8797 cargo run
//   node test/e2e/cloud.mjs INV-XXXX-XXXX-XXXX      (a key from: cargo run -- invite new, with the same DATA_DIR)
import assert from 'node:assert/strict';
import { Cloud } from '../../src/cloud.js';

const memory = () => ({ v: null, async get() { return this.v; }, async set(x) { this.v = x; }, async clear() { this.v = null; } });
const http = (url, o) => fetch(url, { ...o, headers: { ...o.headers, Origin: 'http://localhost' } });
const make = () => new Cloud({ server: process.env.SERVER ?? 'http://127.0.0.1:8797', store: memory(), http, rounds: 1000 });
const invite = process.argv[2]; assert.ok(invite, 'give an invite key');

const phone = make(), tablet = make(), thief = make(), player = (hearts, updated) => ({ version: 1, name: 'Sparky', hearts, updated });
await assert.rejects(phone.start('123456', player(1, 1)), { why: 'needInvite' });
await assert.rejects(phone.redeem('INV-0000-0000-0000'), { why: 'invite' });
await phone.redeem(invite); assert.ok(phone.hasPass);
const syncId = await phone.start('123456', player(1, 1)); assert.match(syncId, /^(\w{4}-){4}\w{4}$/);
assert.equal(await phone.syncId('000000'), null); assert.equal(await phone.syncId('123456'), syncId);

await assert.rejects(tablet.join(syncId, '000000'), { why: 'pin' });
assert.deepEqual(await tablet.join(syncId.toLowerCase(), '123456'), player(1, 1));
await phone.save(player(5, 2)); assert.equal((await tablet.fetch()).hearts, 5);
await tablet.save(player(7, 3));
await assert.rejects(phone.save(player(6, 2.5)), { why: 'newer' }, 'an older save does not overwrite a newer one');
await phone.save(player(9, 4)); assert.equal((await tablet.fetch()).hearts, 9, 'a newer save wins after a clash');
assert.equal((await phone.devices()).length, 2);

for (let i = 0; i < 5; i++) await assert.rejects(thief.join(syncId, `99999${i}`), { why: 'pin' });
await assert.rejects(thief.join(syncId, '123456'), { why: 'locked' }, 'locked for new devices');
assert.equal((await phone.fetch()).hearts, 9, 'known devices still sync while locked');

await phone.changePin('123456', '24681357', player(10, 5));
await assert.rejects(tablet.fetch(), { why: 'rekeyed' });
assert.equal((await tablet.newPin('24681357')).hearts, 10);
assert.equal(await phone.syncId('123456'), null); assert.equal(await phone.syncId('24681357'), syncId);

await phone.remove(); assert.ok(!phone.on && phone.hasPass);
await assert.rejects(tablet.fetch(), { why: 'gone' });
console.log('sync against a real server: all checks passed');

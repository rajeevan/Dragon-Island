import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { code, groups, keys, lock, pinOk, readCode, sha256Head, solve, unlock } from '../src/vault.js';
// Codes: 20 characters that are easy to read, and typed codes are read kindly.
{ const c = code(20); assert.match(c, /^[0-9A-HJKMNP-TV-Z]{20}$/); assert.equal(readCode(groups(c).toLowerCase()), c); assert.equal(readCode('OIL0-0000-0000-0000-0000'), '01100000000000000000'); assert.equal(readCode('K7QM'), null); assert.equal(readCode('U'.repeat(20)), null); }
assert.ok(pinOk('123456') && !pinOk('12345') && !pinOk('12345a'), 'a PIN is at least 6 digits');
// The same Sync ID and PIN always make the same keys, and another PIN makes others.
const id = code(20), a = await keys(id, '123456', 1000), b = await keys(id, '123456', 1000), c = await keys(id, '654321', 1000);
assert.equal(a.rid, b.rid); assert.equal(a.authKey, b.authKey); assert.notEqual(a.authKey, c.authKey); assert.equal(a.rid, c.rid, 'the record id needs no PIN');
assert.equal(Buffer.from(a.rid, 'base64url').length, 16); assert.equal(a.authHash, createHash('sha256').update(Buffer.from(a.authKey, 'base64url')).digest('base64url'));
// A locked player opens only with the right key, for the same record and revision, and unchanged.
const player = { version: 1, name: 'Sparky', hearts: 12, updated: 5 }, blob = await lock(player, a.encKey, a.rid, 3);
assert.deepEqual(await unlock(blob, b.encKey, b.rid, 3), player);
for (const [why, f] of [['wrong PIN', () => unlock(blob, c.encKey, a.rid, 3)], ['older revision', () => unlock(blob, a.encKey, a.rid, 2)], ['other record', () => unlock(blob, a.encKey, 'x' + a.rid.slice(1), 3)], ['changed', () => { const x = blob.slice(); x[20] ^= 1; return unlock(x, a.encKey, a.rid, 3); }]]) await assert.rejects(f, undefined, why);
assert.ok(!new TextDecoder().decode(blob).includes('Sparky'), 'nothing readable in the blob');
// The proof of work matches the server's: SHA-256 of "challenge.n" starts with zero bits.
for (const s of ['', 'abc', 'x'.repeat(55), 'y'.repeat(64), 'z'.repeat(119)]) assert.equal(sha256Head(s), createHash('sha256').update(s).digest().readUInt32BE(0));
const answer = await solve('AAAAtest', 12); assert.equal(createHash('sha256').update(answer).digest().readUInt16BE(0) >> 4, 0);
// Every text for the online copy is in all three languages, with the same placeholders.
const { LANG } = await import('../src/lang.js'), holes = (v) => JSON.stringify(v).match(/\{\w+\}/g)?.sort().join() ?? '';
for (const k of Object.keys(LANG.en).filter((k) => /^(c[A-Z]|tCloud|cloud)/.test(k))) for (const l of ['nl', 'de']) { assert.ok(LANG[l][k], `${l} ${k}`); assert.equal(holes(LANG[l][k]), holes(LANG.en[k]), `${l} ${k}`); }
for (const l of ['nl', 'de']) assert.deepEqual(Object.keys(LANG[l].cErr).sort(), Object.keys(LANG.en.cErr).sort());
console.log('locks for progress online: all checks passed');

// Rooms for playing together: the code, the keys, the locked messages, and the checks on what comes in.
import assert from 'node:assert/strict';
import { LONGEST_MESSAGE, newRoomCode, pad, readRoomCode, roomKeys, seal, unpad, unseal } from '../src/room.js';
import { check, cleanLook, cleanName } from '../src/together.js';
import { BOSS_TOGETHER, TOGETHER_A_DAY, payBossTogether, payTogether } from '../src/earn.js';

const code = newRoomCode();
assert.match(code, /^[0-9A-HJKMNP-TV-Z]{12}$/);
assert.equal(readRoomCode(`${code.slice(0, 4)}-${code.slice(4, 8)}-${code.slice(8)}`.toLowerCase()), code, 'read back as typed');
assert.equal(readRoomCode('TQ4M-9XKD-2PW'), null, 'too short');

// One slow step gives both the room id and the key; the same code gives the same room.
const a = await roomKeys(code, 1000), b = await roomKeys(code, 1000), other = await roomKeys(newRoomCode(), 1000);
assert.equal(a.name, b.name); assert.notEqual(a.name, other.name); assert.equal(a.id.length, 16);

// Locked messages open only with the same room's key, and their size says nothing about what is in them.
const hello = { t: 'hello', s: 'abc', n: 1, name: 'Sparky' };
const box = await seal(a, hello); assert.deepEqual(await unseal(b, box), hello);
assert.equal(await unseal(other, box), null, 'another room cannot open it');
const bent = box.slice(); bent[20] ^= 1; assert.equal(await unseal(a, bent), null, 'a changed message is dropped');
assert.equal((await seal(a, { t: 'pose', s: 'abc', n: 2, x: 1 })).length, box.length, 'short messages are the same size');
for (const n of [10, 100, 600]) assert.ok([64, 256, 1024].includes(pad(new Uint8Array(n)).length));
assert.deepEqual(unpad(pad(new Uint8Array([1, 2, 3]))), new Uint8Array([1, 2, 3]));
assert.throws(() => pad(new Uint8Array(LONGEST_MESSAGE + 1)));
assert.equal(await unseal(a, (await seal(a, ['not', 'a', 'message']))), null, 'a message is an object with t, s and n');

// What comes from friends is checked before the game uses it (plan 4.10).
assert.equal(cleanName('Sparky'), 'Sparky'); assert.equal(cleanName('Drachen Ö 2'), 'Drachen Ö 2');
for (const bad of ['', '   ', 'a'.repeat(13), '<b>x</b>', 'x\ny', 7, null]) assert.equal(cleanName(bad), null, `name ${JSON.stringify(bad)}`);
assert.deepEqual(cleanLook({ color: 'lagoon', hat: 'party', look: 'girl' }), { color: 'lagoon', hat: 'party', neck: null, face: null, look: 'girl', skin: null, hair: null, top: null, dye: null, cap: null, back: null });
assert.equal(cleanLook({ color: 'tartan' }), null); assert.equal(cleanLook({ hat: 'bow' }), null, 'an item in the wrong place');
const look = { color: 'ember' };
assert.ok(check({ t: 'hello', v: 1, name: 'Rex', look, reach: 3, wings: true }));
assert.equal(check({ t: 'hello', v: 1, name: 'Rex', look, reach: 99, wings: true }), null, 'island out of range');
assert.deepEqual(check({ t: 'cheer', k: 'star', extra: 'dropped' }), { t: 'cheer', k: 'star' });
assert.equal(check({ t: 'cheer', k: 'rude' }), null);
assert.equal(check({ t: 'pose', s: 10, lat: 99, fly: 0 }), null);
assert.equal(check({ t: 'plan', gen: 1, phase: 'boss', land: 0, stop: 0 }), null);
assert.equal(check({ t: 'state', gen: 1, land: 0, stop: 6, sums: 3, doing: 'stop' }), null, 'a stop that is not there');
assert.equal(check({ t: 'move', code: 'nope' }), null);
assert.equal(check({ t: 'chat', text: 'hi' }), null, 'no free text');
const boss = { t: 'plan', rev: 3, gen: 1, phase: 'boss', land: 0, stop: 5, order: [0, 2], k: 1, of: 6, turn: 2 };
assert.deepEqual(check(boss), boss);
assert.equal(check({ ...boss, of: 9 }), null, '3 questions for each player'); assert.equal(check({ ...boss, turn: 1 }), null, 'a turn for someone not in the fight');
assert.equal(check({ ...boss, order: [0, 0] }), null);
assert.ok(check({ t: 'ask', k: 0, sum: '12 − ? = 5', choices: [5, 6, 7, 8] }));
assert.equal(check({ t: 'ask', k: 0, sum: 'hello there', choices: [] }), null, 'no words in a question');
assert.ok(check({ t: 'askfriend', id: 7, to: 1, sum: '7 + 8 = ?', choices: [14, 15] }));
assert.equal(check({ t: 'askfriend', id: 7, to: 1, sum: '', choices: [14] }), null, 'pictures are never sent');
assert.ok(check({ t: 'reply', id: 7, pick: null })); assert.equal(check({ t: 'reply', id: 7, pick: 'fifteen' }), null);

// The reward for playing together is small, capped each day, and can be switched off (plan 4.5).
const d = { done: 0 }; let got = 0; for (let i = 0; i < 10; i++) got += payTogether(d, 100);
assert.equal(got, TOGETHER_A_DAY); assert.equal(payTogether(d, 101), 2, 'a new day');
assert.equal(payTogether({ done: 0, togetherPays: false }, 100), 0);
assert.equal(payBossTogether(d, 2), BOSS_TOGETHER); assert.equal(payBossTogether(d, 2), 0, 'once for each boss');

console.log('rooms for playing together: all checks passed');

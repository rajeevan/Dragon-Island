// Runs playing together against a real dragon-server, with three games in one process. Not part of `npm test`, because it needs the server:
//   cd server && DATA_DIR=/tmp/dragon-e2e ORIGINS=http://localhost TRUST_CF=0 POW_BITS=10 PORT=8797 cargo run
//   node test/e2e/together.mjs INV-XXXX-XXXX-XXXX      (a key from: cargo run -- invite new, with the same DATA_DIR)
import assert from 'node:assert/strict';
import { cloud } from '../../src/stores.js';
import { Together, check } from '../../src/together.js';

const SERVER = process.env.SERVER ?? 'http://127.0.0.1:8797', invite = process.argv[2]; assert.ok(invite, 'give an invite key');
class Socket extends WebSocket { constructor(url) { super(url, { headers: { Origin: 'http://localhost' } }); } }
const memory = () => ({ v: null, async get() { return this.v; }, async set(x) { this.v = x; }, async clear() { this.v = null; } });
Object.assign(cloud, { server: SERVER, store: memory(), loaded: true, me: null, http: (url, o) => fetch(url, { ...o, headers: { ...o.headers, Origin: 'http://localhost' } }) });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const soon = async (test, what, tries = 100) => { for (let i = 0; i < tries; i++) { if (test()) return; await wait(50); } assert.fail(`waited for: ${what}`); };

/** Just enough of a game for src/together.js. */
function game(name, done, color = 'ember') {
  const g = { closed: [], stickers: [], save: { data: { name, done, color, wears: { look: 'boy', hat: 'party' }, owned: ['party'] } }, sound: { pop() {} }, hud: { sticker: (slot, e) => g.stickers.push([slot, e]) }, togetherChanged() {}, togetherClosed(why) { g.closed.push(why); }, asks: [], thanked: [], seen: [], friendAsks(name, sum, choices) { g.asks.push([name, sum, choices]); return Promise.resolve(g.answer ?? null); }, friendThanked(right) { g.thanked.push(right); }, bossAsked(slot, m) { g.seen.push(['ask', slot, m.k, m.sum]); }, bossSolved(slot, m) { g.seen.push(['solved', slot, m.k, m.answer]); } };
  g.together = Object.assign(new Together(g), { server: SERVER, Socket, rounds: 1000 }); return g;
}

await cloud.redeem(invite);
const host = game('Sparky', 20), rex = game('Rex', 8, 'lagoon'), ivy = game('Ivy', 14, 'violet');
const H = host.together, R = rex.together, I = ivy.together;

await assert.rejects(R.join('0000-0000-0000'), { why: 'gone' }, 'a room that nobody made');
const code = await H.host(); assert.equal(H.slot, 0); assert.ok(H.leading);
await R.join(code); await I.join(code.toLowerCase());
await soon(() => H.people.length === 3 && R.people.length === 3 && I.people.length === 3, 'everyone sees everyone');
assert.deepEqual(H.people.map((p) => p.name).sort(), ['Ivy', 'Rex', 'Sparky']);
assert.equal(H.friends.get(R.slot).look.color, 'lagoon', 'the dragon looks as it does at home');
assert.equal(H.reach, 1, 'Rex reached only the second island, so the trip can go to the first two');
assert.equal(R.go(0), false, 'only the leader picks');
assert.equal(H.go(2), false, 'not an island Rex has not reached');

// Off on a trip: the room locks itself, and a fourth friend can't come in.
assert.ok(H.go(1)); await soon(() => R.plan.phase === 'trip' && I.plan.phase === 'trip', 'the plan reaches everyone');
assert.equal(R.plan.land, 1); await soon(() => H.locked, 'locked');
const late = game('Late', 30); await assert.rejects(late.together.join(code), { why: 'locked' });

// Everyone does stop 0. Nobody moves on until all are done.
for (const x of [H, R, I]) x.state({ doing: 'stop', land: 1, stop: 0, sums: 0 });
await wait(300); H.done(0); R.done(0); await wait(400);
assert.equal(H.plan.stop, 0, 'Ivy is still busy, so everyone waits');
I.state({ sums: 5 }); await soon(() => H.people.find((p) => p.name === 'Ivy')?.sums === 5, 'the dots under Ivy');
I.done(0); await soon(() => R.plan.stop === 1 && I.plan.stop === 1, 'on to the next stop');

// Stickers, at most one a second.
assert.ok(R.cheer('star')); assert.equal(R.cheer('star'), false, 'too soon');
await soon(() => host.stickers.some(([slot, e]) => slot === R.slot && e === '⭐'), 'the sticker reaches the host');

// The leader drops out: the next one keeps everyone in step, and the sleeping dragon is not waited for.
for (const x of [H, R, I]) x.state({ doing: 'stop', land: 1, stop: 1, sums: 0 });
await wait(300); H.room.ws.close(); await soon(() => R.leading && R.friends.get(0)?.asleep, 'Rex leads while Sparky sleeps');
R.done(1); I.done(1); await soon(() => R.plan.stop === 2 && I.plan.stop === 2, 'moved on without the sleeping dragon');
await soon(() => H.room.ws?.readyState === 1 && !R.friends.get(0)?.asleep, 'Sparky wakes up in the same seat');
assert.equal(H.slot, 0); await soon(() => H.plan.stop === 2, 'and hears the plan');

// The host removes Ivy: everyone else moves to a new room, and Ivy can't follow.
const ivySlot = I.slot; assert.ok(await H.remove(ivySlot)); await soon(() => ivy.closed.includes('removed'), 'Ivy is told');
await soon(() => R.code === H.code && R.on && R.people.length === 2 && H.people.length === 2, 'Rex followed to the new room');
assert.notEqual(H.code, code); await assert.rejects(I.join(code), (e) => ['gone', 'locked'].includes(e.why), 'the old room is no use');

// Ask a friend: Rex is stuck, Sparky is asked and picks 15. A friend who doesn't know passes it on.
host.answer = 15; const help = await R.askFriend(0, '7 + 8 = ?', [13, 14, 15, 16]);
assert.equal(help.pick, 15); assert.equal(help.name, 'Sparky'); assert.deepEqual(host.asks.at(-1), ['Rex', '7 + 8 = ?', [13, 14, 15, 16]]);
R.thank(help.slot, help.id, true); await soon(() => host.thanked.includes(true), 'Sparky hears it was right');
host.answer = null; assert.equal(await R.askFriend(0, '7 + 8 = ?', [13, 14, 15, 16]), null, 'nobody knows');
assert.equal(await R.askFriend(9, '7 + 8 = ?', [15]), null, 'no friend reached that island');

// A whole trip on the first island, then the boss asks in turns: 3 each, Sparky first, one power bar.
H.open(true); await soon(() => !H.locked, 'open again'); H.camp(); await soon(() => R.plan.phase === 'camp', 'back to camp');
assert.ok(H.go(0)); await soon(() => R.plan.phase === 'trip' && R.plan.land === 0, 'second trip');
for (let stop = 0; stop < 6; stop++) {
  for (const x of [H, R]) x.state({ doing: 'stop', land: 0, stop, sums: 0 }); await wait(150); H.done(stop); R.done(stop);
  await soon(() => (stop < 5 ? R.plan.stop === stop + 1 : R.plan.phase === 'boss'), `past stop ${stop}`);
}
assert.deepEqual(R.plan.order, [0, R.slot]); assert.equal(R.plan.of, 6);
const turns = [];
for (let i = 0; i < 6; i++) {
  await soon(() => H.plan.turn >= 0 && H.plan.k === i && R.plan.k === i && R.plan.turn === H.plan.turn, `turn ${i}`);
  const who = H.plan.turn === 0 ? H : R, other = who === H ? rex : host; turns.push(who === H ? 'S' : 'R');
  who.bossAsk(i, '6 + 3 = ?', [8, 9, 10, 11]); await soon(() => other.seen.some(([k, , n]) => k === 'ask' && n === i), 'the others see the question');
  who.bossDone(i, 9); await soon(() => other.seen.some(([k, , n, a]) => k === 'solved' && n === i && a === 9), 'and the right answer');
}
assert.equal(turns.join(''), 'SRSRSR', 'round and round');
await soon(() => H.plan.k === 6 && R.plan.k === 6, 'the power bar is empty: won together');
await soon(() => R.plan.phase === 'camp', 'back to camp after the win', 300);
assert.equal(check({ t: 'ask', k: 1, sum: 'Sparky is great', choices: [] }), null, 'no words in a question');

// Leaving on purpose says goodbye.
R.leave(); await soon(() => H.people.length === 1, 'Rex left'); H.leave();
console.log('playing together against a real server: all checks passed');
process.exit(0);

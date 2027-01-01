// A family's own server (src/address.js): addresses, links that carry them, and the keys that belong to one server.
import assert from 'node:assert/strict';
const kept = new Map();
Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: { getItem: (k) => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, String(v)), removeItem: (k) => kept.delete(k) } });
const { SERVER, cleanServer, readLink, serverAddress, serverAnswers, serverPart, setServerAddress, shownServer } = await import('../src/address.js');
const { Cloud } = await import('../src/cloud.js');
const { LANG } = await import('../src/lang.js');

// Addresses are read kindly, and only ones a page on https can reach are taken.
assert.equal(cleanServer('dragons.example.org'), 'https://dragons.example.org');
assert.equal(cleanServer('  https://Dragons.Example.org:8443/game/ '), 'https://dragons.example.org:8443/game');
assert.equal(cleanServer('http://localhost:8787'), 'http://localhost:8787', 'a test server on this computer');
for (const bad of ['', 'http://dragons.example.org', 'ftp://dragons.example.org', 'https://me:pw@dragons.example.org', 'https://dragons.example.org/?a=1', 'https://dragons.example.org/#x', 'nas', 'javascript:alert(1)', 'https://' + 'a'.repeat(200) + '.org']) assert.equal(cleanServer(bad), null, bad);

// The device keeps the usual server as nothing, and another one as its address.
assert.equal(serverAddress(), SERVER);
assert.equal(setServerAddress('dragons.example.org'), 'https://dragons.example.org'); assert.equal(serverAddress(), 'https://dragons.example.org');
assert.equal(shownServer(), 'dragons.example.org');
assert.equal(setServerAddress(SERVER), SERVER); assert.equal(kept.size, 0);
kept.set('dragon-island-server', 'http://evil.example.org'); assert.equal(serverAddress(), SERVER, 'a kept address is checked again');
kept.clear();

// Links name the server only when it isn't the usual one, and read back the same.
assert.equal(serverPart(SERVER), ''); assert.equal(serverPart('https://dragons.example.org:8443/game'), '&server=https%3A%2F%2Fdragons.example.org%3A8443%2Fgame');
assert.deepEqual(readLink('#room=ABCDEFGHJKMN'), { kind: 'room', code: 'ABCDEFGHJKMN', server: SERVER });
assert.deepEqual(readLink(`#sync=${'A'.repeat(20)}${serverPart('https://dragons.example.org')}`), { kind: 'sync', code: 'A'.repeat(20), server: 'https://dragons.example.org' });
for (const bad of ['#room=ABC', '#room=ABCDEFGHJKMN&server=http%3A%2F%2Fevil.example.org', '#room=ABCDEFGHJKMN&server=%E0%A4%A', '#room=ABCDEFGHJKMN&server=', '#other=ABCDEFGHJKMN', '']) assert.equal(readLink(bad), null, bad);

// The online copy: keys belong to the server they came from, and the link names it.
const memory = () => ({ v: null, async get() { return this.v; }, async set(x) { this.v = structuredClone(x); }, async clear() { this.v = null; } });
{
  const store = memory(); store.v = { pass: 'old-pass' }; const c = new Cloud({ store });
  await c.load(); assert.equal(c.server, SERVER, 'keys from before a server could be chosen are the usual server\'s');
  assert.equal(await c.useServer(SERVER), SERVER); assert.ok(c.hasPass, 'the same server keeps the pass');
  assert.equal(await c.useServer('dragons.example.org'), 'https://dragons.example.org'); assert.ok(!c.hasPass, 'a pass only works on its own server'); assert.equal(store.v, null);
  assert.equal(c.server, 'https://dragons.example.org');
  c.me = { server: c.server, rid: 'x', syncId: 'A'.repeat(20) }; await assert.rejects(c.useServer(SERVER), { why: 'syncing' }, 'not while the progress syncs');
  assert.equal(c.link('AAAA-AAAA-AAAA-AAAA-AAAA', 'https://rajeevan.github.io/Dragon-Island/'), 'https://rajeevan.github.io/Dragon-Island/#sync=AAAAAAAAAAAAAAAAAAAA&server=https%3A%2F%2Fdragons.example.org');
  await c.forget(); assert.equal(c.me, null);
  c.me = { server: c.server, pass: 'p', rid: 'x' }; await c.forget(); assert.deepEqual(c.me, { pass: 'p', server: 'https://dragons.example.org' }, 'forgetting keeps which server the pass is for');
  setServerAddress(SERVER);
}
{ const c = new Cloud({ store: memory() }); await c.load(); assert.equal(c.link('AAAA-AAAA-AAAA-AAAA-AAAA', 'https://rajeevan.github.io/Dragon-Island/'), 'https://rajeevan.github.io/Dragon-Island/#sync=AAAAAAAAAAAAAAAAAAAA', 'the usual server is not named'); }

// The check asks the health route, and anything but "ok" is no.
const answer = (ok, text) => async (url) => { assert.equal(url, 'https://dragons.example.org/v1/health'); return { ok, text: async () => text }; };
assert.equal(await serverAnswers('https://dragons.example.org', answer(true, 'ok\n')), true);
assert.equal(await serverAnswers('https://dragons.example.org', answer(true, '<html>')), false);
assert.equal(await serverAnswers('https://dragons.example.org', answer(false, 'ok')), false);
assert.equal(await serverAnswers('https://dragons.example.org', async () => { throw new TypeError('CORS'); }), false);

// The new texts exist in every language, with the same holes.
const holes = (s) => (s.match(/\{\w+\}/g) ?? []).sort().join();
for (const k of Object.keys(LANG.en).filter((k) => /^(tServer|server[A-Z]|link[A-Z]|cInviteOwn|cPrivacyOwn)/.test(k))) for (const l of ['nl', 'de']) { assert.ok(LANG[l][k], `${l} ${k}`); assert.equal(holes(LANG[l][k]), holes(LANG.en[k]), `${l} ${k}`); }
console.log('own server: all checks passed');

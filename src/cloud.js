// Progress kept online, locked on this device (docs/server-plan.md, section 3; the server's API is in server/README.md).
// Nothing here talks to the server until a parent turns it on: without saved keys, `on` is false and no request is made.
import { SERVER, serverAddress, serverPart, setServerAddress } from './address.js';
import { b64, code, groups, keys, lock, pinOk, random, readCode, solve, SYNC_LENGTH, unlock } from './vault.js';

export { SERVER };
const DB = 'dragon-island-cloud';

/** Where this device keeps its keys: IndexedDB, so the lock key stays a key that can't be read back out. */
export const idbKeys = {
  open() { return new Promise((ok, no) => { const r = indexedDB.open(DB, 1); r.onupgradeneeded = () => r.result.createObjectStore('keys'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); }); },
  async run(mode, act) { const db = await this.open(); return new Promise((ok, no) => { const tx = db.transaction('keys', mode), r = act(tx.objectStore('keys')); tx.oncomplete = () => { db.close(); ok(r?.result); }; tx.onerror = () => { db.close(); no(tx.error); }; }); },
  get() { return this.run('readonly', (s) => s.get('me')); },
  set(v) { return this.run('readwrite', (s) => s.put(v, 'me')); },
  clear() { return this.run('readwrite', (s) => s.delete('me')); },
};

/** Why the server said no, in words the screens use. */
export class CloudError extends Error { constructor(why, status, extra = {}) { super(why); this.why = why; this.status = status; Object.assign(this, extra); } }

export class Cloud {
  /** `server` fixes the address, for tests. Without it, the address is the one this device uses (src/address.js). */
  constructor({ server, store = idbKeys, http = (...a) => fetch(...a), rounds } = {}) { this.fixed = server; this.store = store; this.http = http; this.rounds = rounds; this.me = null; this.loaded = false; }
  /** The server the keys here belong to. An invite pass and a Sync ID only work on the server they came from. */
  get server() { return this.me?.server ?? this.fixed ?? serverAddress(); }
  set server(s) { this.fixed = s; }
  /** Reads what this device keeps. No request is made. Keys from before a server could be chosen are Dragon Island's own. */
  async load() { if (!this.loaded) { try { this.me = (await this.store.get()) ?? null; } catch { this.me = null; } if (this.me && !this.me.server) this.me.server = SERVER; this.loaded = true; } return this.me; }
  get on() { return !!this.me?.rid; }
  get hasPass() { return !!this.me?.pass; }
  async #keep(change) { this.me = { server: this.server, ...(this.me ?? {}), ...change }; await this.store.set(this.me); }
  /** Uses another server on this device. Not while the progress syncs, because the online copy lives on the old server.
   *  The invite pass is forgotten: it only works on the server that gave it. */
  async useServer(address) {
    await this.load(); if (this.on) throw new CloudError('syncing', 0);
    const now = setServerAddress(address); if (this.me && this.me.server !== now) { this.me = null; await this.store.clear(); } return now;
  }

  async #call(method, path, { auth = true, device = this.me?.device, headers = {}, body } = {}) {
    const h = { ...headers }; if (auth && this.me?.authKey) h.Authorization = `DI ${this.me.authKey}`; if (device) h['X-DI-Device'] = device;
    let res; try { res = await this.http(`${this.server}${path}`, { method, headers: h, body, cache: 'no-store', credentials: 'omit' }); } catch { throw new CloudError('offline', 0); }
    if (res.ok) return res;
    let j = {}; try { j = await res.json(); } catch { /* no details */ }
    const why = { 401: j.reason === 'rekeyed' ? 'rekeyed' : 'pin', 403: j.reason === 'device' ? 'device' : j.error === 'invite key not valid' ? 'invite' : 'refused', 404: 'gone', 409: j.error === 'too many devices' ? 'devices' : 'exists', 412: 'newer', 413: 'big', 429: j.retryAfter ? 'locked' : 'busy', 507: 'full' }[res.status] ?? 'server';
    throw new CloudError(why, res.status, { wait: j.retryAfter, rev: +res.headers.get('X-DI-Rev') || j.rev });
  }
  async #work() { const { challenge, bits } = await (await this.#call('GET', '/v1/work', { auth: false, device: null })).json(); return solve(challenge, bits); }

  /** A proof of work for something new on the server, such as a room. */
  work() { return this.#work(); }
  /** Uses an invite key on this device. Throws CloudError('invite') for a wrong, used or old key. */
  async redeem(invite) {
    const body = JSON.stringify({ invite: String(invite).trim(), work: await this.#work() });
    const { pass } = await (await this.#call('POST', '/v1/invite/redeem', { auth: false, device: null, headers: { 'Content-Type': 'application/json' }, body })).json();
    await this.#keep({ pass });
  }
  /** Turns on: a new Sync ID, keys from it and the PIN, and the first locked copy. Resolves to the Sync ID, grouped. */
  async start(pin, player) {
    if (!pinOk(pin)) throw new CloudError('shortPin', 0); if (!this.me?.pass) throw new CloudError('needInvite', 0);
    const syncId = code(SYNC_LENGTH), k = await keys(syncId, pin, this.rounds), device = b64(random());
    const blob = await lock(player, k.encKey, k.rid, 1), work = await this.#work();
    const saved = { ...this.me }; this.me = { ...saved, authKey: k.authKey };
    try { await this.#call('PUT', `/v1/sync/${k.rid}`, { device, headers: { 'X-DI-Pass': saved.pass, 'X-DI-Work': work, 'Content-Type': 'application/octet-stream' }, body: blob }); } catch (e) { this.me = saved; throw e; }
    await this.#keep({ syncId, rid: k.rid, encKey: k.encKey, authKey: k.authKey, authHash: k.authHash, device, rev: 1, seen: 1 });
    return groups(syncId);
  }
  /** Joins from another device with the Sync ID and PIN. Resolves to the player kept online, for the game to ask before loading. */
  async join(text, pin) {
    const syncId = readCode(text); if (!syncId) throw new CloudError('badCode', 0); if (!pinOk(pin)) throw new CloudError('pin', 0);
    const k = await keys(syncId, pin, this.rounds), device = b64(random()), saved = this.me;
    this.me = { ...(saved ?? {}), authKey: k.authKey };
    try { await this.#call('POST', `/v1/sync/${k.rid}/devices`, { device }); } catch (e) { this.me = saved; throw e; }
    await this.#keep({ syncId, rid: k.rid, encKey: k.encKey, authKey: k.authKey, authHash: k.authHash, device, rev: 0, seen: 0 });
    return this.fetch();
  }
  /** The newest copy online, unlocked, or null when there is none. Refuses an older revision than one seen before. */
  async fetch() {
    const res = await this.#call('GET', `/v1/sync/${this.me.rid}`), rev = +res.headers.get('X-DI-Rev');
    if (!(rev >= (this.me.seen ?? 0))) throw new CloudError('rollback', 0);
    let player; try { player = await unlock(await res.arrayBuffer(), this.me.encKey, this.me.rid, rev); } catch { throw new CloudError('broken', 0); }
    await this.#keep({ rev, seen: rev }); return player;
  }
  /** Saves a player. When another device saved first, the newer of the two (by `updated`) wins, as on the device. */
  async save(player) {
    for (let tries = 0; tries < 3; tries++) {
      const rev = this.me.rev + 1, body = await lock(player, this.me.encKey, this.me.rid, rev);
      try { await this.#call('PUT', `/v1/sync/${this.me.rid}`, { headers: { 'If-Match': String(this.me.rev), 'Content-Type': 'application/octet-stream' }, body }); await this.#keep({ rev, seen: rev }); return; } catch (e) {
        if (e.why !== 'newer') throw e; const far = await this.fetch(); if ((far?.updated ?? 0) >= (player.updated ?? 0)) throw new CloudError('newer', 412);
      }
    }
    throw new CloudError('busy', 0);
  }
  /** Checks a PIN against this device's keys, without asking the server. */
  async pinRight(pin) { if (!this.on || !pinOk(pin)) return false; const k = await keys(this.me.syncId, pin, this.rounds); return k.authHash === this.me.authHash; }
  /** The Sync ID, only with the right PIN. */
  async syncId(pin) { return (await this.pinRight(pin)) ? groups(this.me.syncId) : null; }
  async devices() { return (await this.#call('GET', `/v1/sync/${this.me.rid}/devices`)).json(); }
  async removeDevice(n) { await this.#call('DELETE', `/v1/sync/${this.me.rid}/devices/${n}`); }
  /** A new PIN: new keys, the progress locked again, and every other device shut out until it gets the new PIN. */
  async changePin(oldPin, pin, player) {
    if (!(await this.pinRight(oldPin))) throw new CloudError('pin', 0); if (!pinOk(pin)) throw new CloudError('shortPin', 0);
    const k = await keys(this.me.syncId, pin, this.rounds), rev = this.me.rev + 1, body = await lock(player, k.encKey, k.rid, rev);
    await this.#call('POST', `/v1/sync/${this.me.rid}/rekey`, { headers: { 'If-Match': String(this.me.rev), 'X-DI-New-Auth': k.authHash, 'Content-Type': 'application/octet-stream' }, body });
    await this.#keep({ encKey: k.encKey, authKey: k.authKey, authHash: k.authHash, rev, seen: rev });
  }
  /** After a PIN change elsewhere: the new PIN. The PIN change removed this device, so it is added again. */
  async newPin(pin) {
    const k = await keys(this.me.syncId, pin, this.rounds), saved = this.me; this.me = { ...saved, authKey: k.authKey, encKey: k.encKey, authHash: k.authHash };
    try { await this.#call('POST', `/v1/sync/${saved.rid}/devices`); await this.#keep({}); return await this.fetch(); } catch (e) { this.me = saved; throw e; }
  }
  /** Deletes the copy online and forgets the keys here. */
  async remove() { await this.#call('DELETE', `/v1/sync/${this.me.rid}`); await this.forget(); }
  /** Stops syncing on this device only. The invite pass stays, so it can be turned on again. */
  async forget() { const pass = this.me?.pass; this.me = pass ? { pass, server: this.server } : null; if (pass) await this.store.set(this.me); else await this.store.clear(); }
  /** The link to open on another device: the code is after #, so it never reaches a server. It names the server when it isn't the usual one. */
  link(syncIdGrouped, page = location.href) { const u = new URL(page); u.hash = `sync=${syncIdGrouped.replace(/-/g, '')}${serverPart(this.server)}`; return u.href; }
}
export { readCode, groups };

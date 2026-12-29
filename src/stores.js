// Where progress is kept. Every store has the same three functions, so another one can be added without touching the game:
//
//   open(id)    resolves to true when this store can be used now, for the player with this id
//   load()      resolves to the saved player, or null when there is none
//   save(data)  stores the whole player; `data.id` names the player and `data.updated` is the time in milliseconds
//
// The first store in STORES is the device itself. The others are copies elsewhere, and the newest copy wins.
import { Cloud } from './cloud.js';

const KEY = 'dragon-island';

/** This browser, on this device. It answers at once, so the game can start without waiting. */
export const deviceStore = {
  open: async () => true,
  read(key = KEY) { try { return JSON.parse(localStorage.getItem(key)); } catch { return null; } },
  /** The player who was here before another one was loaded. */
  readBefore: () => deviceStore.read(`${KEY}-before`),
  writeBefore: (data) => deviceStore.write(data, `${KEY}-before`),
  load: async () => deviceStore.read(),
  async save(data) { deviceStore.write(data); },
  write(data, key = KEY) { try { localStorage.setItem(key, JSON.stringify(data)); } catch { /* storage is off: play on */ } },
};
/** The player's claude.ai account, only when the game runs as a page there. */
export const claudeStore = {
  async open() {
    if (!window.claude?.use) return false;
    const [db, user] = await Promise.all([claude.use('db'), claude.use('user')]), id = db && user && (await user.id()); if (!id) return false;
    this.doc = db.doc(`data/users/${id}/${KEY}`); return true;
  },
  async load() { const s = await this.doc.get(); if (s.exists) return JSON.parse(s.data().json); if (s.metadata?.fromCache) throw new Error('offline'); return null; },
  async save(data) { await this.doc.set({ json: JSON.stringify(data) }); },
};
/** Dragon Island's own server, only when a parent turned it on here (src/cloud.js). Without that, no request is ever made.
 *  Not on claude.ai, where the page can't reach other servers. */
export const cloud = new Cloud();
/** Remembers the last problem, such as a PIN changed on another device, for the parents' screen. */
const note = (p) => p.then((x) => { cloud.problem = null; return x; }, (e) => { cloud.problem = e?.why ?? 'server'; throw e; });
export const serverStore = {
  async open() { if (globalThis.window?.claude?.use) return false; await cloud.load(); return cloud.on; },
  load: () => note(cloud.fetch()),
  save: (data) => note(cloud.save(data)),
};
export const COPIES = [claudeStore, serverStore];

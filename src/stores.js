// Where progress is kept. Every store has the same three functions, so another one can be added without touching the game:
//
//   open(id)    resolves to true when this store can be used now, for the player with this id
//   load()      resolves to the saved player, or null when there is none
//   save(data)  stores the whole player; `data.id` names the player and `data.updated` is the time in milliseconds
//
// The first store in STORES is the device itself. The others are copies elsewhere, and the newest copy wins.
const KEY = 'dragon-island';

/** This browser, on this device. It answers at once, so the game can start without waiting. */
export const deviceStore = {
  open: async () => true,
  read() { try { return JSON.parse(localStorage.getItem(KEY)); } catch { return null; } },
  load: async () => deviceStore.read(),
  async save(data) { deviceStore.write(data); },
  write(data) { try { localStorage.setItem(KEY, JSON.stringify(data)); } catch { /* storage is off: play on */ } },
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
/** Add a central server here. README.md shows an example. */
export const COPIES = [claudeStore];

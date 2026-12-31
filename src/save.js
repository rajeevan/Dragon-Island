// The player's progress: always on the device first, then copied to every other store that is available.
import { ROUTE, upgrade } from './route.js';
import { COPIES, deviceStore } from './stores.js';

const newId = () => globalThis.crypto?.randomUUID?.() ?? `p${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;
const blank = () => ({ version: 1, route: ROUTE, id: newId(), updated: 0, hearts: 0, done: 0, player: null, name: null, color: null, lang: null, muted: false, openAll: false, learn: {}, history: {}, spent: 0, owned: [], wears: {}, earned: null, reviewPays: true, lineNumbers: true, hideAnswers: false, helpWait: 5, limit: 0, play: { sec: 0, last: 0 }, rest: null, bow: 0, boss: {}, quests: {}, monsters: {}, week: null });

export class Save {
  constructor(device = deviceStore, copies = COPIES) {
    this.device = device; this.copies = copies; this.ready = [];
    const old = device.read(); this.data = { ...blank(), ...(old?.version === 1 ? upgrade(old) : {}) };
  }
  write() { this.data.updated = Date.now(); this.device.write(this.data); this.#later(); }
  /** Starts over as the same player. */
  erase() { const { id, lang, muted, reviewPays, lineNumbers, hideAnswers, helpWait, limit, play } = this.data; this.data = { ...blank(), id, lang, muted, reviewPays, lineNumbers, hideAnswers, helpWait, limit, play }; this.write(); }
  /** Loads another player, or the same one from another device. The player who was here is set aside, so it can be undone. */
  replace(player) { this.device.writeBefore(this.data); this.data = { ...blank(), ...upgrade(player), id: player.id ?? newId() }; this.write(); }
  /** The player to go back to, if there is one. */
  get before() { const b = this.device.readBefore?.(); return b?.version === 1 ? upgrade(b) : null; }
  /** Looks in the other stores for newer progress and hands it to `found`, which returns false when it is not a good moment. */
  async connect(found) {
    for (const store of this.copies) {
      try {
        if (!(await store.open(this.data.id))) continue;
        const far = await store.load();
        if (far?.version === 1 && far.updated > this.data.updated) { if (!found({ ...blank(), ...upgrade(far) })) continue; this.device.write(this.data); }
        this.ready.push(store); if (this.data.updated && (!far || this.data.updated > far.updated)) this.#later();
      } catch (e) { console.warn('A copy of the progress could not be reached', e); }
    }
  }
  #later() {
    if (!this.ready.length || this.timer) return;
    this.timer = setTimeout(async () => {
      const sent = this.data.updated;
      for (const s of this.ready) try { await s.save(this.data); } catch (e) { console.warn('A copy of the progress could not be saved', e); }
      this.timer = null; if (sent !== this.data.updated) this.#later();
    }, 2500);
  }
}

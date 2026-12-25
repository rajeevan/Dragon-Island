// Progress lives in this browser. On a claude.ai page it is also kept with the account, so it follows to another device.
const KEY = 'dragon-island';
const blank = () => ({ version: 1, updated: 0, hearts: 0, done: 0, player: null, name: null, color: null, lang: null, muted: false, openAll: false, learn: {} });

export class Save {
  constructor() {
    let old = null; try { old = JSON.parse(localStorage.getItem(KEY)); } catch { /* storage is off: play on */ }
    this.data = { ...blank(), ...(old?.version === 1 ? old : {}) };
  }
  write() {
    this.data.updated = Date.now();
    try { localStorage.setItem(KEY, JSON.stringify(this.data)); } catch { /* storage is off */ }
    this.#later();
  }
  erase() { const { lang, muted } = this.data; this.data = { ...blank(), lang, muted }; this.write(); }
  /** Looks for newer progress from another device and hands it to `found`. */
  async connect(found) {
    try {
      if (!window.claude?.use) return;
      const [db, user] = await Promise.all([claude.use('db'), claude.use('user')]); if (!db || !user) return;
      const id = await user.id(); if (!id) return;
      const doc = db.doc(`data/users/${id}/${KEY}`), snap = await doc.get();
      if (snap.metadata?.fromCache && !snap.exists) return;
      const far = snap.exists ? JSON.parse(snap.data().json) : null;
      if (far?.version === 1 && far.updated > this.data.updated) { if (!found({ ...blank(), ...far })) return; try { localStorage.setItem(KEY, JSON.stringify(this.data)); } catch { /* storage is off */ } }
      this.doc = doc; if (this.data.updated && (!far || this.data.updated > far.updated)) this.#later();
    } catch (e) { console.warn('Progress stays in this browser', e); }
  }
  #later() {
    if (!this.doc || this.timer) return;
    this.timer = setTimeout(async () => { const json = JSON.stringify(this.data); try { await this.doc.set({ json }); } catch (e) { console.warn('Could not save to the account', e); } this.timer = null; if (json !== JSON.stringify(this.data)) this.#later(); }, 2500);
  }
}

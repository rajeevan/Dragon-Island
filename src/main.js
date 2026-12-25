import * as THREE from 'three';
import './styles.css';
import { Board } from './board.js';
import { Dragon } from './dragon.js';
import { Hud } from './hud.js';
import { Island, RIVER, STOPS_AT, onPath } from './island.js';
import { deviceLanguage, setLanguage, t } from './lang.js';
import { History } from './history.js';
import { LANDS } from './lands.js';
import { LESSONS, PER_ISLAND } from './lessons.js';
import { Learner } from './learn.js';
import { Save } from './save.js';
import { Sound } from './audio.js';
import { Sparks } from './sparks.js';
import { PIECES, makeStops } from './stops.js';
import { clamp, damp, lerp, smooth } from './util.js';

const SIZE = [0.8, 0.8, 0.95, 1, 1.05, 1.1, 1.15]; // by stops finished on the first island
const V = (x, y, z) => new THREE.Vector3(x, y, z);

class Game {
  constructor() {
    this.renderer = new THREE.WebGLRenderer({ canvas: document.getElementById('view'), antialias: true, powerPreference: 'high-performance' });
    this.renderer.shadowMap.enabled = true; this.ratio = Math.min(window.devicePixelRatio || 1, 2);
    this.camera = new THREE.PerspectiveCamera(50, 1, 0.3, 1900);
    this.save = save; this.#read(); this.sound = new Sound(save.data.muted); this.sound.setTheme('island');
    this.dragon = new Dragon(); this.board = new Board(); this.#build(this.#landOf(save.data.done));
    this.time = 0; this.timers = []; this.keys = new Set(); this.run = 0; this.eye = V(0, 5, 10); this.aim = V(0, 0, 0); this.off = [0, 0];
    this.hud = new Hud(this); this.#input(); addEventListener('resize', () => this.resize()); this.resize(); this.home();
    save.connect((far) => { if (this.mode !== 'title' || this.hud.over.classList.contains('on')) return false; save.data = far; this.#read(); setLanguage(far.lang ?? deviceLanguage()); this.hud.relabel(); this.sound.setMuted(far.muted); this.home(); return true; });
  }
  #read() { this.learner = new Learner(this.save.data.learn); this.history = new History(this.save.data.history); }
  #landOf(stop) { return Math.min(LANDS.length - 1, Math.floor(stop / PER_ISLAND)); }
  /** Builds one island and puts the dragon on it. */
  #build(land) {
    if (this.land === land) return;
    if (this.island) { this.scene.remove(this.dragon.group, this.board.group); this.island.dispose(); }
    this.land = land; this.island = new Island(land); this.scene = this.island.scene; this.stops = makeStops(land); this.sparks = new Sparks(this.scene);
    this.scene.add(this.dragon.group, this.board.group, ...this.stops.map((s) => s.group)); if (this.hud) this.resize();
  }
  /** The same, behind a cover, because building holds up the page for a moment. */
  async #travel(go, land) {
    if (this.land === land) return;
    this.hud.cover(t('flyTo', { land: t('lands', {}, land) })); await go(new Promise((r) => setTimeout(r, 550)));
    try { this.#build(land); } finally { this.cut = true; this.hud.cover(null); }
  }
  resize() {
    const w = innerWidth, h = innerHeight; this.renderer.setPixelRatio(this.ratio); this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h; this.camera.fov = w > h ? 42 : 52; this.camera.updateProjectionMatrix();
    this.sparks.points.material.uniforms.px.value = (h * this.ratio) / (2 * Math.tan((this.camera.fov * Math.PI) / 360));
  }

  // ---- Buttons
  home() {
    this.#stopStory(); this.hud.cover(null); this.mode = 'title'; const d = this.save.data; this.#build(this.#landOf(d.done)); const from = this.land * PER_ISLAND, n = Math.min(d.done - from, 5);
    this.dragon.paint(d.color ?? 'ember'); this.#dress(d.done); this.#place(STOPS_AT[n]);
    if (!d.name) this.dragon.setEgg(true, 0); else this.dragon.setEgg(false);
    this.stops.forEach((s, i) => s.reset(from + i < d.done)); this.board.hide(); this.paused = false; this.cut = true; this.hud.show('title');
  }
  async start() {
    const d = this.save.data;
    // Older saves have no player name yet, so everyone is asked once. An empty answer is fine.
    if (d.player === null) { const my = this.run, who = await this.hud.player(); if (my !== this.run) return; d.player = who; this.save.write(); }
    if (!d.color) { const my = this.run, c = await this.hud.eggs(); if (my !== this.run) return; d.color = c; this.save.write(); this.dragon.paint(c); this.dragon.setEgg(true, 0); }
    if (d.name && this.learner.due().length >= 3) return this.#story(async (go) => { await this.#snack(go); if (d.done < LESSONS.length) await this.#journey(go, d.done); else this.home(); });
    this.playFrom(Math.min(d.done, LESSONS.length - 1));
  }
  playFrom(i) { const d = this.save.data; if (!d.color || d.player === null) return this.start(); this.#story((go) => this.#journey(go, i)); }
  speak(l) { this.save.data.lang = l; this.save.write(); setLanguage(l); this.hud.relabel(); this.hud.show('title'); }
  pause() { if (this.mode === 'title' || this.paused || this.hud.over.classList.contains('on')) return; this.paused = true; this.save.write(); this.hud.paused(); }
  resume() { this.paused = false; }
  mute() { const d = this.save.data; d.muted = !d.muted; this.save.write(); this.sound.setMuted(d.muted); }
  erase() { this.save.erase(); this.#read(); this.home(); }

  // ---- The story, written as a script. It is dropped when the child goes home.
  #stopStory() { this.run++; this.timers = []; this.leg = null; }
  #story(script) {
    this.#stopStory(); const my = this.run, never = new Promise(() => {});
    // Every step passes through `go`, so an abandoned story never continues.
    const go = async (p) => { const v = await p; return my === this.run ? v : never; };
    script(go).catch((e) => console.error(e));
  }
  wait(sec) { return new Promise((done) => this.timers.push({ at: this.time + sec, done })); }
  /** Plays on from a stop, counted over all islands. */
  async #journey(go, first) {
    const d = this.save.data;
    for (let land = this.#landOf(first); ; land++) {
      await this.#travel(go, land); const start = Math.max(0, first - land * PER_ISLAND);
      this.#dress(Math.max(first, land * PER_ISLAND)); this.#place(STOPS_AT[start]); this.stops.forEach((s, i) => s.reset(i < start)); this.sparks.refill(); this.cut = true;
      this.dragon.setEgg(first === 0 && land === 0, 0); this.hud.show('play'); this.hud.hearts(d.hearts); this.mode = 'story';
      for (let i = start; i < PER_ISLAND; i++) { this.at = i; await this.#stop(go, i); if (i < PER_ISLAND - 1) await this.#walk(go, i); }
      if ((await this.#fly(go)) !== 'next') { this.home(); return; }
    }
  }
  async #stop(go, i) {
    const stop = this.stops[i], all = this.land * PER_ISLAND + i, { skill, easy } = LESSONS[all], d = this.save.data, name = d.name ?? '';
    stop.reset(false); this.learner.begin(); this.hud.progress(0); this.mode = 'story';
    await go(this.wait(0.5)); await go(this.hud.talk(t('intro', { name }, all), t('ready')));
    for (let done = 0; done < PIECES;) {
      const quick = await this.#sum(go, this.learner.next(skill, { easy }));
      // Quick answers in a row move two pieces, so a child who knows it gets through sooner.
      const two = quick && this.learner.streak >= 3 && PIECES - done > 1, n = two ? 2 : 1;
      this.mode = 'story'; this.hud.cheer(two ? t('fast') : this.#praise()); await go(this.wait(0.35));
      for (let k = 0; k < n; k++) { this.#piece(i, done++); this.hud.progress(done); await go(this.wait(k < n - 1 ? 0.45 : Math.min(1.5, stop.speed + 0.35))); }
    }
    await this.#reward(go, i);
  }
  /** Now and then the child's own name is in the cheer. */
  #praise() { const { player } = this.save.data, own = player && Math.random() < 0.4; return own ? t('called', { player }, Math.floor(Math.random() * 3)) : t('yes', {}, Math.floor(Math.random() * 5)); }
  #piece(i, n) {
    const { dragon, sound } = this, { kind } = this.stops[i];
    if (kind === 'egg') { dragon.crack(n + 1); sound.count(n); this.sparks.burst(this.#near(0, 2, 1.2), 8, [[1, 0.93, 0.75]], 0.6); return; }
    this.stops[i].play(n);
    if (kind === 'eat') this.timers.push({ at: this.time + 0.68, done: () => { dragon.chomp(); sound.count(n); } });
    else if (kind === 'fly') { if (this.land === 0) dragon.wings = Math.max(dragon.wings, 0.4 + 0.6 * ((n + 1) / PIECES)); dragon.jump(); sound.shimmer(); }
    else { if (kind === 'fire') dragon.chomp(); sound.count(n); }
  }
  async #reward(go, i) {
    const d = this.save.data, all = this.land * PER_ISLAND + i, first = this.stops[i].kind === 'egg'; this.sound.fanfare(); this.hud.confetti(); this.stops[i].finish();
    if (first) {
      this.dragon.hatch(); this.sparks.burst(this.#near(0, 2, 0), 40, undefined, 1.5); await go(this.wait(2.9)); this.dragon.jump();
      if (!d.name) { d.name = await go(this.hud.name()); this.save.write(); this.dragon.jump(); }
    } else this.dragon.jump();
    d.done = Math.max(d.done, all + 1); this.dragon.wantSize = Math.max(this.dragon.wantSize, SIZE[Math.min(6, all + 1)]); if (i === PER_ISLAND - 1) this.dragon.wear(this.land);
    this.#earn(5); this.save.write(); this.hud.show('play'); if (!first) this.hud.cheer(t('outro', { name: d.name }, all)); await go(this.wait(2.2)); this.hud.progress(null);
  }
  /** One sum, with as much help as it takes. Resolves to true for a quick, unaided answer. */
  #sum(go, q) {
    this.mode = 'ask'; this.hud.cheer(''); if (q.help) this.board.set(q); else this.board.hide(); this.#boardSpot();
    let tries = 0, helped = false, counting = 0; const from = this.time, given = [], waited = this.learner.waited(q);
    const showAll = () => { q.help = 2; this.board.set(q); this.#boardSpot(); this.hud.helpLabel(2); };
    const count = async () => {
      const my = ++counting, run = this.run, live = () => my === counting && run === this.run && this.mode === 'ask';
      await this.wait(q.op === '-' && q.a <= 20 ? 1.3 : 0.5);
      for (let i = 0; i < this.board.counted.length; i++) { if (!live()) return; const n = this.board.pulse(i); this.hud.words(String(n), true); this.sound.count(i); await this.wait(q.op === 'x' || this.board.steps?.[i] === 10 ? 0.75 : 0.42); }
      if (live() && tries > 1) this.hud.point(q.answer);
    };
    return go(new Promise((done) => this.hud.ask(q, this.learner.choices(q), {
      answer: (n) => {
        tries++;
        if (n !== q.answer) {
          given.push(n);
          this.sound.hmm(); this.dragon.wonder(); if (q.help < 2) showAll(); else if (tries === 1) this.board.set(q); this.#boardSpot();
          this.hud.words(t(tries > 1 ? 'together' : 'retry')); if (tries > 1) count(); return false;
        }
        counting++; const ms = (this.time - from) * 1000, quick = this.learner.solved(q, { tries, helped, ms }); this.history.answer(q, { tries, helped, ms, given, waited }); this.#earn(1); this.save.write();
        this.sound.heart(this.learner.streak, quick); this.dragon.jump(); this.sparks.burst(this.dragon.inEgg ? this.#near(0, 2.5, 1) : this.dragon.mouth, 12);
        this.wait(0.75).then(() => { this.hud.ask(null); this.board.hide(); done(quick); }); return true;
      },
      help: () => { helped = true; if (q.help < 2) showAll(); else count(); },
    })));
  }
  #earn(n) { this.save.data.hearts += n; this.hud.hearts(this.save.data.hearts, true); }
  async #walk(go, i) {
    this.mode = 'walk'; this.hud.show('play'); this.hud.progress(null); this.lat = this.target = 0; this.hud.hint(t('steer'));
    await go(new Promise((done) => { this.leg = { to: STOPS_AT[i + 1], done }; })); this.hud.hint(''); this.save.write();
  }
  /** Sums from earlier days. The dragon is hungry for exactly these. */
  async #snack(go) {
    const d = this.save.data, name = d.name, n = Math.min(6, this.learner.due().length), from = this.#landOf(d.done) * PER_ISLAND; await this.#travel(go, this.#landOf(d.done)); this.at = Math.min(d.done - from, 5);
    this.#dress(d.done); this.#place(STOPS_AT[this.at]); this.stops.forEach((s, i) => s.reset(from + i < d.done)); this.cut = true; this.dragon.setEgg(false); this.learner.begin();
    this.hud.show('play'); this.hud.hearts(d.hearts); this.hud.progress(0, n); this.mode = 'story'; await go(this.wait(0.4)); await go(this.hud.talk(`${t('snack', { name })} ${t('snackSub')}`, t('ready')));
    for (let i = 0; i < n; i++) { const q = this.learner.nextReminder(); if (!q) break; await this.#sum(go, q); this.mode = 'story'; this.dragon.chomp(); this.hud.cheer(this.#praise()); this.hud.progress(i + 1, n); await go(this.wait(1.1)); }
    this.sound.fanfare(); this.hud.confetti(); this.dragon.jump(); this.#earn(5); this.save.write(); await go(this.wait(2));
  }
  async #fly(go) {
    this.mode = 'fly'; this.flight = 0; this.hud.show('play'); this.hud.progress(null); this.sound.fanfare(); await go(this.wait(11));
    this.hud.confetti(); this.sound.fanfare(); return go(this.hud.finish(this.land));
  }

  // ---- Moving things
  #dress(done) { const w = done >= 6 ? 1 : 0.4, size = SIZE[Math.min(6, done)]; Object.assign(this.dragon, { size, wantSize: size, wings: w, flying: 0 }); this.dragon.wear(this.#landOf(this.save.data.done) - (this.save.data.done < LESSONS.length ? 1 : 0)); }
  #place(s) { this.s = s; this.lat = this.target = 0; this.speed = 0; this.turn = 0; this.flight = null; this.face = this.mode === 'title' ? 1 : 0; }
  /** A point near the dragon, in the frame of the path. */
  #near(x, y, z) { const p = onPath(this.s), c = Math.cos(p.yaw), s = Math.sin(p.yaw); return V(p.x + x * c + z * s, p.y + y, p.z - x * s + z * c); }
  get wide() { return innerWidth > innerHeight; }
  #boardSpot() {
    const b = this.board, d = this.dragon, p = onPath(this.s); b.group.rotation.y = p.yaw;
    b.low = this.wide ? 1 : d.inEgg ? 2.9 : 4.3 * d.size + (d.gear === 2 ? 0.7 : 0); b.group.position.copy(this.#near(0, b.low + b.h / 2, -1.6));
  }
  #input() {
    const el = this.renderer.domElement; let id = null, x = 0;
    el.addEventListener('pointerdown', (e) => { if (id !== null) return; id = e.pointerId; x = e.clientX; el.setPointerCapture(id); this.sound.start(); if (this.mode === 'title' && !this.dragon.inEgg) { this.dragon.jump(); this.sound.shimmer(); } else if (this.dragon.inEgg) this.dragon.wobble = 1; });
    el.addEventListener('pointermove', (e) => { if (e.pointerId !== id) return; if (this.mode === 'walk') this.target += ((e.clientX - x) / Math.min(innerWidth, 560)) * 13; x = e.clientX; });
    for (const n of ['pointerup', 'pointercancel']) el.addEventListener(n, (e) => { if (e.pointerId === id) id = null; });
    addEventListener('keydown', (e) => this.keys.add(e.key)); addEventListener('keyup', (e) => this.keys.delete(e.key));
    document.addEventListener('visibilitychange', () => { this.sound.setHidden(document.hidden); if (document.hidden) this.pause(); });
  }
  step(dt) {
    if (this.paused) dt = 0;
    if (this.mode !== 'title' && dt) { this.unsaved = (this.unsaved ?? 0) + dt; if (this.unsaved > 5) { this.history.played(this.unsaved); this.unsaved = 0; } }
    this.time += dt; const T = this.time, d = this.dragon, g = d.group;
    const due = this.timers.filter((x) => x.at <= T); if (due.length) { this.timers = this.timers.filter((x) => x.at > T); due.forEach((x) => x.done()); }
    if (this.mode === 'walk') {
      const k = this.keys, dir = (k.has('ArrowRight') || k.has('d') ? 1 : 0) - (k.has('ArrowLeft') || k.has('a') ? 1 : 0), left = this.leg ? this.leg.to - this.s : 0;
      const bridge = smooth(5, 0, Math.max(RIVER[0] - 1 - this.s, this.s - RIVER[1] - 1)), lim = lerp(3.4, 1.7, clamp(bridge, 0, 1));
      this.target = clamp(this.target + dir * 7 * dt, -lim, lim); if (left < 9) this.target = damp(this.target, 0, 3, dt);
      this.speed = damp(this.speed, clamp(left * 1.6, 0, 8.5), 3, dt); this.s += this.speed * dt; const was = this.lat; this.lat = damp(this.lat, this.target, 7, dt); this.turn = damp(this.turn, dt ? clamp((this.lat - was) / dt / 7, -1, 1) : 0, 8, dt);
      const got = this.sparks.collect(g.position); if (got) { this.#earn(got); this.streak = T - (this.last ?? 0) < 0.9 ? this.streak + 1 : 0; this.last = T; this.sound.heart(this.streak, false); this.hud.hint(''); }
      if (this.leg && left < 0.15) { const { done } = this.leg; this.leg = null; done(); }
    } else { this.speed = damp(this.speed, 0, 8, dt); this.turn = damp(this.turn, 0, 8, dt); this.lat = damp(this.lat, 0, 4, dt); }
    d.size = damp(d.size, d.wantSize, 2, dt);
    // The dragon turns to the child for a question, and to the path for everything else.
    const ask = this.mode === 'ask'; this.face = damp(this.face, ask || d.shell.visible || this.mode === 'title' || (this.mode === 'story' && this.stops[this.at ?? 0].wantOpen) ? 1 : 0, 6, dt);
    const p = onPath(this.s, this.lat), stand = ask && this.board.show ? 1 : 0; this.side = damp(this.side ?? 0, stand, 5, dt);
    const home = this.#near(this.wide ? -(this.board.w / 2 + 1.7) * this.side : -1.5 * this.side, 0, (this.wide ? 0 : 1.2) * this.side);
    if (this.mode === 'fly') {
      this.flight += dt; const f = this.flight, up = smooth(0.4, 3, f), a = Math.max(0, f - 1) * 0.62, r = 20 * smooth(0, 4, f), c = this.#near(0, 0, -12); d.flying = up;
      const at = (q) => V(c.x + Math.sin(q) * r, 2.2 + up * (13 + Math.sin(T) * 1.2), c.z + 12 - (1 - Math.cos(q)) * r); const now = at(a), then = at(a + 0.05);
      g.position.copy(now); g.rotation.set(0, lerp(g.rotation.y, Math.atan2(-(then.x - now.x), -(then.z - now.z)), 1), -0.25 * up);
      if (Math.random() < dt * 25) this.sparks.burst(g.position, 1, undefined, 0.3);
    } else {
      d.flying = this.mode === 'title' && this.save.data.done >= 6 ? 0.25 : 0;
      g.position.set(home.x + (p.x - onPath(this.s).x), 2.32, home.z + (p.z - onPath(this.s).z)); g.rotation.set(0, p.yaw + this.face * (Math.PI - (this.mode === 'title' || !this.wide ? 0.25 : -0.35) * 1) - this.turn * 0.6, 0);
    }
    d.update(dt, T, { speed: this.speed, turn: this.turn });
    this.stops.forEach((s, i) => { s.group.visible = Math.abs(STOPS_AT[i] - this.s) < 130; if (s.group.visible) s.update(dt, T); });
    this.board.update(dt, T); this.#look(dt || 0.016); this.island.update(T, g.position, this.camera); this.sparks.update(dt, T, this.s, this.mode === 'walk');
  }
  #look(dt) {
    const w = innerWidth, h = innerHeight, tan = Math.tan((this.camera.fov * Math.PI) / 360), [cr, cb] = this.hud.covered(), m = this.mode, g = this.dragon.group.position;
    let eye, aim, off = [0, 0], rate = 3;
    if (m === 'ask') {
      // Fit the dragon and the board into the part of the screen the buttons leave free.
      const b = this.board, on = b.show, wide = this.wide, top = 84, W = w - cr, H = Math.max(160, h - cb - top);
      const x0 = on ? (wide ? -(b.w / 2 + 3.3) : Math.min(-3.3, -(b.w / 2 + 0.2))) : -2.6, x1 = on ? b.w / 2 + 0.2 : 2.6, y0 = -0.3, y1 = on ? b.low + b.h + 0.2 : 4.6;
      const D = Math.max((y1 - y0) / 2 / tan / (H / h), (x1 - x0) / 2 / (tan * (w / h)) / (W / w)) + (wide ? 0.4 : 1.6), cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
      eye = this.#near(cx, cy + D * 0.06, D); aim = this.#near(cx, cy, 0); off = [cr / 2, h / 2 - (top + H / 2)]; rate = 4;
    } else if (m === 'story') {
      const far = this.wide ? 1 : 1.5, open = this.stops[this.at]?.wantOpen, close = this.at === 0;
      eye = close ? this.#near(1.5, 4, 10.5 * far) : open ? this.#near(3.4, 4.2, 9.5 * far) : this.#near(6.2, 6.2, 9.5 * far); aim = close ? this.#near(0, 1.9, 0) : open ? this.#near(0, 2.4, -1) : this.#near(0.4, 1.4, this.at === 5 ? -5 : -6); off = [cr / 2, cb / 2 * 0.8];
    } else if (m === 'walk') { const b = onPath(this.s - 9.5, this.lat * 0.5), a = onPath(this.s + 9, this.lat * 0.4); const far = this.wide ? 1 : 1.35; eye = V(lerp(a.x, b.x, far), 7.1 * (this.wide ? 1 : 1.12), lerp(a.z, b.z, far)); aim = V(a.x, 2.6, a.z); rate = 5; }
    else if (m === 'fly') { const f = smooth(0, 2.5, this.flight); eye = this.#near(lerp(5, 9, f), lerp(4, 17, f), lerp(11, 25, f)); aim = g.clone().lerp(this.#near(0, 9, -14), 0.35 * f); rate = 2.5; }
    else { // Keep the dragon in the gap between the title and the buttons.
      const [a, b] = this.hud.gap(), s = Math.sin(this.time * 0.25) * 1.2, D = Math.max(9.6, 2.5 / tan / ((b - a) / h), 2.4 / (tan * (w / h))); eye = this.#near(s - 1, 3.4, D); aim = this.#near(0, 2.1, 0); off = [0, h / 2 - (a + b) / 2]; }
    const cut = this.cut; this.cut = false; const k = cut ? 1 : 1 - Math.exp(-rate * dt);
    this.eye.lerp(eye, k); this.aim.lerp(aim, k); this.off = this.off.map((v, i) => lerp(v, off[i], k));
    this.camera.position.copy(this.eye); this.camera.lookAt(this.aim); this.camera.setViewOffset(w, h, this.off[0], this.off[1], w, h);
  }
  render() { this.renderer.render(this.scene, this.camera); }
  loop() {
    let last = performance.now(), slow = 0, frames = 0, acc = 0;
    const tick = (now) => {
      requestAnimationFrame(tick); const raw = (now - last) / 1000; last = now; this.step(Math.min(raw, 0.05)); this.render();
      if (raw < 0.2) { acc += raw; frames++; }
      if (acc > 2) { // On slower tablets, trade a little sharpness for smooth motion.
        slow = acc / frames > 1 / 45 ? slow + 1 : 0;
        if (slow >= 2) { if (this.ratio > 1) { this.ratio = Math.max(1, this.ratio - 0.25); this.resize(); } else this.island.sun.castShadow = false; slow = 0; }
        acc = frames = 0;
      }
    };
    requestAnimationFrame(tick);
  }
}

const save = new Save();
setLanguage(save.data.lang ?? deviceLanguage());
document.getElementById('loading').textContent = t('loading');
Promise.race([document.fonts.load('40px "Lilita One"'), new Promise((r) => setTimeout(r, 3000))]).catch(() => {}).then(() => requestAnimationFrame(() => setTimeout(() => {
  try { const game = (window.game = new Game()); if (location.hash !== '#manual') game.loop(); document.body.classList.add('ready'); }
  catch (e) { console.error(e); document.getElementById('loading').textContent = t('no3d'); }
}, 30)));

import * as THREE from 'three';
import './styles.css';
import { Archery } from './archery.js';
import { Board } from './board.js';
import { Dragon } from './dragon.js';
import { HangingClock, HangingPicture } from './hangclock.js';
import { Hud } from './hud.js';
import { Kid, spot } from './kid.js';
import { GROUND, Island, RIVER, STOPS_AT, onPath } from './island.js';
import { deviceLanguage, setLanguage, t } from './lang.js';
import { finished, payBack, payExtra, payPath, payPiece, payReview, payStop, payTogether, payBossTogether, present, taken, WRONGS } from './earn.js';
import { Energy, HASTY, SHOW_ANSWERS } from './energy.js';
import { History, dayKey } from './history.js';
import { CHALLENGE, CHALLENGE_LAND, LANDS, SHAPES, SHAPE_LAND } from './lands.js';
import { ChallengeRun } from './challenge.js';
import { ShapeRun } from './shapes.js';
import { levelFor } from './shapelogic.js';
import { EXTRA, LESSONS, PER_ISLAND, SUMS, ahead, before, formsOf, hangs, shoots } from './lessons.js';
import { Learner, SKILLS } from './learn.js';
import { BOSSES } from './bosses.js';
import { start as offline } from './install.js';
import { Save } from './save.js';
import { Sound } from './audio.js';
import { paint } from './kit.js';
import { MINIS, Mini } from './mini.js';
import { CLEAN, READY, puzzle, solution, worth } from './puzzle.js';
import { split } from './split.js';
import { World } from './world.js';
import { Together, togetherOn } from './together.js';
import { Sparks } from './sparks.js';
import { PIECES, VISITORS, makeStops, monster } from './stops.js';
import { clamp, damp, lerp, smooth } from './util.js';
import { ITEM, ITEMS, find, outfit, owns, packAfter, purse, wear } from './wardrobe.js';

// On a wide screen everyone keeps one place during a whole stop: the child left of the dragon, the board on the right in a fixed space.
const BESIDE = { x: 5.4, w: 7, h: 5, kid: -2.6 };
// The clock is as big as fits: over the dragon and the child on an upright screen, next to them on a wide one. [size, x, how deep the post stands, turn]
const CLOCK = { tall: [2.6, -0.45, 0, 0], wide: [2.15, 6.3, -3.6, 0.28] };
/** The friendly monster: on which stop of an island it comes (halfway), how many sums it asks, how many must be right at the first try, and the seconds for each. */
const MONSTER = { at: 3, asks: 3, need: 2, sec: 12 };
/** Where the child starts walking on the very first start, a little way back along the path from the egg. */
const FIND_FROM = -14;
const SIZE = [0.8, 0.8, 0.95, 1, 1.05, 1.1, 1.15]; // by stops finished on the first island
const V = (x, y, z) => new THREE.Vector3(x, y, z);

class Game {
  constructor() {
    this.renderer = new THREE.WebGLRenderer({ canvas: document.getElementById('view'), antialias: true, powerPreference: 'high-performance' });
    this.renderer.shadowMap.enabled = true; this.ratio = Math.min(window.devicePixelRatio || 1, 2);
    this.camera = new THREE.PerspectiveCamera(50, 1, 0.3, 1900);
    this.save = save; this.#read(); this.sound = new Sound(save.data.muted); this.sound.setTheme('island');
    this.dragon = new Dragon(); this.kid = new Kid(); this.kidAt = V(2.3, 0, 1.5); this.kidSide = 1; this.glide = 0; this.shift = 0; this.board = new Board(); this.archery = new Archery(); this.clock = new HangingClock(); this.pic = new HangingPicture(); this.#build(this.#landOf(save.data.done));
    this.time = 0; this.timers = []; this.keys = new Set(); this.run = 0; this.eye = V(0, 5, 10); this.aim = V(0, 0, 0); this.off = [0, 0];
    this.together = new Together(this); this.hud = new Hud(this); this.#input(); addEventListener('resize', () => this.resize()); this.resize(); this.home(); this.hud.openLink(); addEventListener('hashchange', () => this.hud.openLink()); // a link opened in a tab that already has the game
    if (togetherOn() && !this.hud.pendingRoom) this.together.rejoin().then((back) => { if (back) this.playTogether(); });
    save.connect((far) => { if (this.mode !== 'title' || this.hud.over.classList.contains('on')) return false; save.data = far; this.#arrive(); return true; });
  }
  /** Starts over from the first screen with the player that is now in the save. */
  #arrive() { const d = this.save.data; this.#read(); setLanguage(d.lang ?? deviceLanguage()); this.hud.relabel(); this.sound.setMuted(d.muted); this.home(); }
  replace(player) { this.save.replace(player); this.#arrive(); }
  #read() { this.learner = new Learner(this.save.data.learn); this.#reach(); this.history = new History(this.save.data.history); this.energy = new Energy((this.save.data.play ??= {}), { limit: () => this.save.data.limit }); }
  /** Which kinds of sums may come back to look back at. */
  #reach(stop = 0) { this.learner.shut = ahead(Math.max(stop, this.save.data.done)); }
  #landOf(stop) { return Math.min(LANDS.length - 1, Math.floor(stop / PER_ISLAND)); }
  /** Builds one island and puts the dragon on it. */
  #build(land) {
    const back = () => { this.scene = this.island.scene; this.scene.add(this.dragon.group, this.kid.group); }; if (this.land === land) { if (this.scene !== this.island.scene) back(); return; }
    this.#drop();
    this.land = land; this.island = new Island(land); this.scene = this.island.scene; this.stops = makeStops(land); this.board.setLand(land); this.sparks = new Sparks(this.scene);
    this.scene.add(this.dragon.group, this.kid.group, this.board.group, this.archery.group, this.clock.group, this.pic.group, ...this.stops.map((s) => s.group)); this.clothe(); if (this.hud) this.resize();
  }
  /** Takes everyone off the island that is built now, and frees it. */
  #drop() { if (!this.island) return; for (const x of [this.dragon, this.kid, this.board, this.archery, this.clock, this.pic]) x.group.removeFromParent(); this.island.dispose(); this.cl = null; this.frame = null; }
  /** The same, behind a cover, because building holds up the page for a moment. */
  async #travel(go, land) {
    if (this.land === land) { this.#build(land); return; }
    this.hud.cover(t('flyTo', { land: t('lands', {}, land) })); await go(new Promise((r) => setTimeout(r, 550)));
    try { this.#build(land); } finally { this.cut = true; this.hud.cover(null); }
  }
  resize() {
    const w = innerWidth, h = innerHeight; this.renderer.setPixelRatio(this.ratio); this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h; this.camera.fov = w > h ? 42 : 52; this.camera.updateProjectionMatrix();
    if (this.mode === 'world') { this.world.frame(this.camera, w, h); this.hud.labels(this.world.spots(this.camera, w, h)); }
    if (this.mode === 'shapes') this.shapes?.resize(); if (this.mode === 'challenge') this.cl?.resize();
    if (this.board.show) this.#boardSpot(); this.mini?.resize();
    this.sparks.points.material.uniforms.px.value = (h * this.ratio) / (2 * Math.tan((this.camera.fov * Math.PI) / 360));
  }

  // ---- The map of all islands
  /** Shows the map. The dragon stands on the island it is on now. */
  #toWorld(at) {
    const d = this.save.data; this.world ??= new World(); this.world.set(d.done, d.openAll, at); this.board.hide(); this.hud.tags([]); this.scene = this.world.scene; this.scene.add(this.dragon.group, this.kid.group); this.mode = 'world';
    this.kid.group.scale.setScalar(1.4); Object.assign(this.dragon, { size: 1.45, wantSize: 1.45, wings: Math.max(this.dragon.wings, d.done >= PER_ISLAND ? 1 : 0.4) }); this.hud.show('world'); this.resize(); this.world.update(0.001, this.time, this.dragon, this.kid, this.#rides);
  }
  get #rides() { return this.save.data.done >= PER_ISLAND && !!this.save.data.wears.look; }
  openWorld() { this.#stopStory(); this.#toWorld(this.land); }
  /** Pinching, the wheel or the + and − buttons. `x` and `y` are the point on the screen to zoom around. */
  zoomMap(z, x = innerWidth / 2, y = innerHeight / 2) { const w = this.world; if (this.mode !== 'world' || !w?.view) return; if (w.zoomTo(z, w.seaAt(this.camera, x, y))) this.hud.labels(w.spots(this.camera, innerWidth, innerHeight)); this.hud.zoomed(w.zoom); }
  /** Dragging the zoomed map: what was under the finger stays under it. */
  dragMap(from, x, y) { const w = this.world; if (this.mode !== 'world' || w.zoom <= 1) return; w.look(this.camera); w.move(from.clone().sub(w.seaAt(this.camera, x, y))); w.look(this.camera); }
  /** A tap on an island: the dragon flies there first, and then the island opens. */
  async visit(land) {
    const w = this.world; if (this.mode !== 'world' || w.trip) return; if (!w.isOpen(land)) { this.sound.hmm(); this.hud.closed(land); return; }
    if (this.picking) { this.picking = false; if (this.together.go(land)) this.sound.fanfare(); this.playTogether(); return; }
    const my = this.run; if (land !== w.at) { this.sound.shimmer(); this.dragon.wings = 1; this.hud.flying(land); await w.fly(land); if (my !== this.run) return; this.sound.fanfare(); this.hud.labels(w.spots(this.camera, innerWidth, innerHeight)); } this.hud.show('world'); if (land === SHAPES) this.hud.shapeIsland(); else if (land === CHALLENGE) this.hud.challengeIsland(); else this.hud.island(land);
  }

  // ---- Buttons
  home(asleep = false) {
    if (this.together?.on) this.together.leave(); this.picking = false; this.hud?.tags([]);
    this.#stopStory(); this.dragon.wantSleep = asleep ? 1 : 0; this.hud.cover(null); this.mode = 'title'; const d = this.save.data; this.#build(this.#landOf(d.done)); const from = this.land * PER_ISLAND, n = Math.min(d.done - from, 5);
    this.#dress(d.done); this.#place(STOPS_AT[n]);
    if (!d.name) this.dragon.setEgg(true, 0); else this.dragon.setEgg(false);
    this.stops.forEach((s, i) => s.reset(from + i < d.done)); this.board.hide(); this.paused = false; this.cut = true; this.hud.show('title');
  }
  async start(at) {
    const d = this.save.data;
    // Older saves have no player name yet, so everyone is asked once. An empty answer is fine.
    if (d.player === null) { const my = this.run, who = await this.hud.player(); if (my !== this.run) return; d.player = who; this.save.write(); }
    if (!d.color) { const my = this.run, c = await this.hud.eggs(); if (my !== this.run) return; d.color = c; this.save.write(); this.clothe(); this.dragon.setEgg(true, 0); }
    if (!d.wears.look) { const my = this.run, k = await this.hud.kids(); if (my !== this.run) return; d.wears.look = k; this.save.write(); this.clothe(); }
    if (!d.wears.charm) { const my = this.run, c = await this.hud.charms(); if (my !== this.run) return; d.wears.charm = c; this.save.write(); this.clothe(); }
    if (at !== undefined) return this.playFrom(at);
    if (d.name && this.learner.due().length >= 3) return this.#story(async (go) => { await this.#snack(go); if (d.done < LESSONS.length) await this.#journey(go, d.done); else this.home(); });
    this.playFrom(Math.min(d.done, LESSONS.length - 1));
  }
  playFrom(i) { const d = this.save.data; if (!d.color || d.player === null || !d.wears.look || !d.wears.charm) return this.start(i); this.#story((go) => this.#journey(go, i)); }
  speak(l) { this.save.data.lang = l; this.save.write(); setLanguage(l); this.hud.relabel(); this.hud.show('title'); }
  pause() { if (this.calm || this.paused || this.hud.over.classList.contains('on')) return; this.paused = true; this.save.write(); this.hud.paused(); }
  resume() { this.paused = false; }
  mute() { const d = this.save.data; d.muted = !d.muted; this.save.write(); this.sound.setMuted(d.muted); }
  erase() { this.save.erase(); this.#read(); this.home(); }

  /** Dresses everyone. `trial` is worn on top of it, to see how something looks. */
  clothe(trial = {}) {
    const d = this.save.data, o = { ...outfit(d), ...trial }, dragon = this.dragon, egg = dragon.inEgg, n = dragon.cracked; this.outfit = o;
    if ((o.color ?? 'ember') !== this.painted) { this.painted = o.color ?? 'ember'; dragon.paint(this.painted); dragon.setEgg(egg, n); }
    dragon.wear(o); dragon.saddled = d.done >= PER_ISLAND && !!d.wears.look; dragon.saddle.visible = dragon.saddled;
    this.kid.dress(o); this.kid.group.visible = !!d.wears.look; this.sparks.setCharm(o.charm); this.hud?.charm(o.charm);
  }
  wardrobe() { this.mode = 'dress'; this.look = null; this.hud.wardrobe(); }

  // ---- The story, written as a script. It is dropped when the child goes home.
  #stopStory() { this.run++; this.trip = null; this.hud?.root?.classList.remove('together'); this.facing = false; this.trick = this.fire = null; this.stage = false; this.wins = 0; this.nap = false; this.dragon.wantSleep = 0; this.race = null; this.hud?.race(null); this.#closeMini(); this.#leave(); this.#bossGone(); this.archery.clear(); this.hud.bubbles(0); this.timers = []; this.leg = null; this.finding = null; if (this.shapes) { this.shapes.stop(); this.shapes = null; } this.cl?.stop(); this.frame = null; }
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
      if (land !== this.#landOf(first)) { this.#toWorld(land - 1); this.hud.flying(land); this.sound.shimmer(); await go(this.wait(0.7)); await go(this.world.fly(land)); this.sound.fanfare(); await go(this.wait(0.9)); }
      await this.#travel(go, land); const start = Math.max(0, first - land * PER_ISLAND);
      this.#dress(Math.max(first, land * PER_ISLAND)); this.#place(STOPS_AT[start]); this.stops.forEach((s, i) => s.reset(i < start)); this.sparks.refill((leg, i) => taken(d, land * PER_ISLAND + leg, i)); this.#hidePacks(land); this.cut = true;
      this.dragon.setEgg(first === 0 && land === 0, 0); this.hud.show('play'); this.hud.hearts(purse(d)); this.mode = 'story';
      if (first === 0 && land === 0 && !d.name && !this.trip && !(d.rest?.at === 0 && d.rest.pieces)) await this.#findEgg(go);
      let skip = false;
      for (let i = start; i < PER_ISLAND; i++) { this.at = i; if ((await this.#stop(go, i, i === start)) === 'skip') { skip = true; break; } if (i === PER_ISLAND - 1) break; await this.#rest(go, land * PER_ISLAND + i + 1, 0); await this.#walk(go, i); }
      if (skip) continue;
      if (!this.nap) await this.#boss(go);
      const end = await this.#fly(go); if (end === 'quest') { this.playQuest(land); return; } if (end !== 'next') { this.home(); return; } if (this.nap) { this.#place(STOPS_AT[PER_ISLAND - 1]); this.cut = true; await this.#rest(go, (land + 1) * PER_ISLAND, 0); }
    }
  }
  /** The very first start: the child walks along the path alone and finds the egg. The story starts from there. */
  async #findEgg(go) {
    const egg = STOPS_AT[0], there = egg - 1.2;
    this.#place(FIND_FROM); this.finding = egg; this.kidAt.set(1.9, 0, 0); this.cut = true; this.mode = 'walk'; this.hud.progress(null); this.hud.cheer(t('findWalk'));
    await go(new Promise((done) => { this.leg = { to: there, done }; }));
    // From here on everything stands where the egg is, as in every stop. The child keeps standing where the walk ended.
    this.mode = 'story'; this.hud.cheer(''); this.#place(egg); this.kidAt.z += egg - there; this.finding = null; this.dragon.wobble = 1; this.sound.shimmer(); await go(this.wait(0.8));
    this.kid.jump(); await go(this.hud.talk(t('findEgg'), t('findLook')));
  }
  /** Packages that were not found yet lie halfway along the path. */
  #hidePacks(land) {
    const d = this.save.data;
    this.sparks.setPacks(STOPS_AT.slice(1).flatMap((to, i) => { const item = packAfter(land * PER_ISLAND + i); return item && !owns(d, item.id) ? [{ s: (STOPS_AT[i] + to) / 2 + 9, id: item.id }] : []; }));
  }
  async #found(id) {
    const d = this.save.data; find(d, id); this.save.write(); this.sound.fanfare(); this.paused = true; const my = this.run, on = await this.hud.found(id); if (my !== this.run) return;
    if (on) { wear(d, ITEM[id].slot, id); this.save.write(); this.clothe(); this.dragon.jump(); this.kid.jump(); } this.paused = false;
  }
  async #stop(go, i, opening) {
    const stop = this.stops[i], all = this.land * PER_ISLAND + i, d = this.save.data, name = d.name ?? '', L = this.learner, again = finished(d, all);
    // On a trip with friends the sums still come from this child's own learning: never from a stop the child hasn't reached (plan 4.2).
    const own = this.trip && all > d.done ? d.done : all, lesson = LESSONS[own], pays = !this.trip || all <= d.done; this.friendAsked = 0;
    stop.reset(false); this.stage = true; this.#reach(own); L.begin(lesson, shoots(all) ? SUMS - 1 : SUMS, before(own)); this.mode = 'story';
    // After a break halfway, the stop goes on where it was.
    let done = 0; if (opening) await this.#morning(go); if (opening && d.rest?.at === all && d.rest.pieces) { done = L.asked = d.rest.pieces; d.rest.pieces = 0; if (stop.kind === 'egg') this.dragon.setEgg(true, done); else stop.jump(done); } this.hud.progress(done / PIECES);
    const more = again && opening ? ` ${t('practice', {}, this.outfit.charm)}` : ''; await go(this.hud.talk(t('intro', { name }, all) + more, t('ready')));
    // One sum for every piece. After mistakes, one or two more come before the last piece. Halfway there is a treat.
    for (let n = done + 1, half = done >= PIECES / 2; done < PIECES; n++) {
      if (shoots(all) && done === PIECES - 1 && n >= SUMS + Math.min(EXTRA, L.misses)) { await go(this.wait(1.4)); const wrong = await this.#shoot(go, lesson); if (pays) this.#earn(payPiece(d, all, done, wrong)); this.#piece(i, done++); this.hud.progress(1); this.save.write(); await go(this.wait(Math.min(1.5, stop.speed + 0.35))); break; }
      L.form = formsOf(own)[done < PIECES / 2 ? 0 : 1]; L.force = formsOf(own).every((f) => f === 'missing'); const easy = this.wins > 0, wrong = await this.#sum(go, easy ? L.easy() : L.next(lesson.skill)); this.#feel(easy, wrong); this.mode = 'story'; this.hud.cheer(this.#praise());
      if (done === PIECES - 1 && n < SUMS + Math.min(EXTRA, L.misses)) { await go(this.wait(0.8)); continue; }
      if (pays) this.#earn(payPiece(d, all, done, wrong)); this.#piece(i, done++); this.hud.progress((this.pieceNow = done / PIECES)); this.save.write(); this.together.state({ sums: done }); await go(this.wait(Math.min(1.5, stop.speed + 0.35)));
      if (done === PIECES / 2 && !half) {
        half = true;
        if (this.trip && i === MONSTER.at && this.land < LANDS.length - 1 && this.#landOf(d.done) > this.land) {
          await this.#monster(go, true); // on a trip the monster's sums are only practice, and only from an island this child reached (plan 4.4)
        } else if (i === MONSTER.at && !this.trip && !this.dragon.inEgg && this.land < LANDS.length - 1 && d.done < (this.land + 1) * PER_ISLAND && !d.monsters?.[this.land]) {
          if (await this.#monster(go)) return 'skip';
        } else {
          await this.#event(go, this.events = (this.events ?? Math.floor(Math.random() * 4) - 1) + 1);
        }
      }
      if (this.nap && done < PIECES) await this.#rest(go, all, done);
    }
    if (this.wins > 0) { this.wins = 0; this.nap = this.energy.ready; } await this.#reward(go, i);
  }
  /** After every sum of a stop: a child who gets tired first gets easy sums, so that it stops on a success. */
  #feel(easy, wrong) {
    const E = this.energy; if (easy) { this.eased++; if (!wrong) this.wins--; if (this.wins > 0 && this.eased < 4) return; this.wins = 0; if (E.ready) this.nap = true; else E.fresh(); return; }
    if (!this.nap && E.low && !this.dragon.inEgg) { this.why = E.why; this.wins = 2; this.eased = 0; }
  }
  /** The dragon gets sleepy and asks for a break. The child may always play on. Tomorrow the stop goes on after `pieces`. */
  async #rest(go, all, pieces) {
    if (!this.nap || this.dragon.inEgg) return; this.nap = false; const d = this.save.data, name = d.name ?? '', E = this.energy, D = this.dragon, sec = E.data.sec;
    this.board.hide(); this.mode = 'ask'; D.wantSleep = 0.55; await go(this.wait(0.7)); D.yawn(); this.sound.lullaby(); await go(this.wait(1.6));
    const bed = await go(this.hud.talk(t('sleepy', { name }), t('oneGame'), t('playOn'))); this.history.rest(sec, this.why ?? [], bed); E.fresh(true); if (!bed) { D.wantSleep = 0; D.jump(); this.mode = 'story'; this.save.write(); return; }
    d.rest = { day: dayKey(Date.now()), at: all, pieces: all === d.done ? pieces : 0, gift: true }; this.save.write(); if (this.together.on) { this.together.leave(); this.trip = null; this.hud?.root?.classList.remove('together'); } // the dragon waves and flies home; the friends carry on
    await this.#play(go, MINIS[(this.history.data.rests.filter((r) => r.took).length - 1) % MINIS.length]);
    D.yawn(); this.sound.lullaby(); await go(this.wait(1)); D.wantSleep = 1; this.hud.cheer(t('goodNight', { name })); await go(this.wait(4)); this.home(true); return new Promise(() => {}); // the story ends here
  }
  /** One small game, only for fun. */
  async #play(go, kind) {
    const { sound } = this, canvas = this.hud.mini(t('minis', { name: this.save.data.name ?? '' }, kind)); this.hud.hint('');
    await go(new Promise((done) => { this.mini = new Mini(canvas, kind, { color: this.painted, done, sound: (what, n) => { if (what === 'good') sound.count(n + 2); else if (what === 'pop') sound.tap(); else sound.splash(); } }); }));
    sound.fanfare(); this.hud.confetti(); this.#closeMini(); this.cut = true;
  }
  #closeMini() { if (this.mini) { this.mini = null; this.hud.mini(''); } }
  /** The dragon slept well, and kept something for the child who came back. */
  async #morning(go) {
    const d = this.save.data, day = dayKey(Date.now()); if (!present(d, day)) return;
    this.mode = 'ask'; await go(this.wait(0.5)); this.dragon.jump(); await go(this.hud.talk(t('morning', { name: d.name ?? '' }), t('thanks'))); this.#earn(payBack(d, day)); this.save.write(); this.sound.fanfare(); this.hud.confetti(); await go(this.wait(1.2)); this.mode = 'story';
  }
  /** A short treat halfway a stop: a trick, balloons or bubbles to pop, or a visitor. Nothing to earn, nothing to get wrong. */
  async #event(go, n) {
    const kind = this.dragon.inEgg ? 'bubbles' : ['trick', 'balloons', 'visit', 'bubbles'][n % 4], round = Math.floor(n / 4); this.mode = 'story';
    if (kind === 'trick') { this.trick = { from: this.time, kind: round % 3 }; this.hud.cheer(t('trick')); this.sound.shimmer(); this.kid.jump(); await go(this.wait(2.3)); this.trick = null; this.sound.fanfare(); this.dragon.jump(); await go(this.wait(0.8)); }
    else if (kind === 'balloons') { this.hud.cheer(t('popAir')); await go(this.hud.bubbles(12, (k) => { this.sound.pop(k); if (k % 3 === 2) this.dragon.jump(); }, true)); }
    else if (kind === 'bubbles') { this.hud.cheer(t('pop')); await go(this.hud.bubbles(12, (k) => { this.sound.count(k % 8); this.dragon.chomp(); })); }
    else {
      const m = (this.visitor = new THREE.Mesh(VISITORS[round % VISITORS.length](), paint)); m.castShadow = true; m.userData.from = this.time; this.scene.add(m); this.hud.cheer(t('visit')); this.sound.shimmer();
      await go(this.wait(2)); this.dragon.jump(); this.kid.jump(); this.sound.heart(3, true); await go(this.wait(2.2)); this.#leave();
    }
  }
  /** Halfway through an island, once, a friendly monster offers three sums from the next island. Two right at the first try, each in time, and the dragon flies straight there. */
  async #monster(go, practice = false) {
    const d = this.save.data, nextLand = this.land + 1, next = nextLand * PER_ISLAND, land = t('lands', {}, nextLand), n = MONSTER.asks;
    const m = (this.visitor = new THREE.Mesh(monster(this.land), paint)); m.castShadow = true; m.userData = { from: this.time, stay: true }; this.scene.add(m);
    this.sound.shimmer(); this.board.hide(); this.mode = 'story'; if (!practice) { (d.monsters ??= {})[this.land] = true; this.save.write(); }
    const want = await go(this.hud.talk(practice ? t('monsterPractice', { land, n }) : t('monsterAsk', { land, n, need: MONSTER.need }), t('monsterTry'), t('monsterStay'), true));
    if (!want) { this.#leave(); return false; }
    const nextSkills = [...new Set(LESSONS.slice(next, next + PER_ISLAND).flatMap((l) => l.skill))], tmp = new Learner({ levels: Object.fromEntries(nextSkills.map((id) => [id, 0.72])) });
    let right = 0; this.hud.progress(0, n);
    for (let k = 0; k < n && (practice || (right < MONSTER.need && right + n - k >= MONSTER.need)); k++) {
      const q = tmp.next(nextSkills); Object.assign(q, { help: 0, type: false, form: 'answer', want: q.answer, why: 'monster', stop: -1 }); this.mode = 'ask'; this.question = q;
      const ok = await go(new Promise((done) => {
        const limit = MONSTER.sec * (SKILLS.find((s) => s.id === q.skill)?.slow ?? 1), run = this.run; let over = false;
        const end = (yes) => { if (over) return; over = true; this.question = null; this.countdown = null; this.hud.timeLeft(null); this.hud.onAnswer = this.hud.onHelp = null; if (!yes) this.hud.point(q.want); this.wait(yes ? 0.9 : 1.6).then(() => { this.hud.ask(null); done(yes); }); };
        this.hud.ask(q, tmp.choices(q), { answer: (x) => { const yes = x === q.want; if (yes) { this.sound.heart(right + 1, true); this.dragon.jump(); this.kid.jump(); } else { this.sound.hmm(); this.dragon.wonder(); } end(yes); return yes; }, help: () => {} }); this.hud.helpLabel(null);
        this.countdown = { from: this.time + SHOW_ANSWERS, limit, end: () => { if (run !== this.run) return; this.sound.hmm(); this.hud.words(t('monsterLate')); end(false); } };
      }));
      if (ok) right++; this.mode = 'story'; this.hud.progress((k + 1) / n, n); this.hud.cheer(ok ? this.#praise() : ''); await go(this.wait(0.6));
    }
    this.#leave(); this.hud.progress(null);
    if (practice) { this.hud.cheer(t('monsterThanks')); this.sound.fanfare(); await go(this.wait(1.6)); this.hud.progress(this.pieceNow ?? 0); return false; }
    if (right < MONSTER.need) { this.hud.cheer(t('monsterMiss')); await go(this.wait(1.8)); this.hud.progress(this.pieceNow ?? 0); return false; }
    // Off it goes. On the first island the dragon gets its big wings here.
    d.done = Math.max(d.done, next); this.#reach(); this.save.write(); this.sound.fanfare(); this.hud.confetti(); this.hud.cheer(t('monsterWin', { land }));
    if (this.dragon.wings < 1) { this.sparks.burst(this.#near(0, 2.2, 0), 30, [[1, 0.85, 0.3], [1, 1, 1]], 1.6); this.sound.shimmer(); } this.dragon.wings = 1; this.clothe(); this.dragon.jump(); await go(this.wait(1.6));
    this.mode = 'fly'; this.flight = 0; await go(this.wait(4.2)); this.mode = 'story';
    return true;
  }
  /** The monster's sums have a time; this runs it out. */
  #tick() { const c = this.countdown; if (!c) return; const left = Math.min(c.limit, c.limit - (this.time - c.from)); this.hud.timeLeft(Math.max(0, left / c.limit), left); if (left <= 0) c.end(); }
  #leave() { const m = this.visitor; if (!m) return; m.parent?.remove(m); m.geometry.dispose(); this.visitor = null; }
  // ---- Playing together (docs/server-plan.md, section 4; src/together.js)
  /** The camp, then a trip when the leader picks an island, then the camp again, until the player leaves. */
  playTogether() {
    if (!this.together.on) return this.home();
    this.#story(async (go) => { for (;;) { await this.#camp(go); await this.#trip(go); } });
  }
  /** Friends land next to the dragon. Resolves when the leader sent everyone on a trip that this child can go on. */
  async #camp(go) {
    const d = this.save.data, T = this.together, ready = (p) => p.phase === 'trip' && p.land <= this.#landOf(d.done); if (ready(T.plan)) return;
    await this.#travel(go, this.#landOf(d.done)); const from = this.land * PER_ISLAND, n = Math.min(d.done - from, 5);
    this.#dress(d.done); this.#place(STOPS_AT[n]); this.dragon.setEgg(!d.name, 0); this.stops.forEach((s, i) => s.reset(from + i < d.done)); this.board.hide(); this.facing = true; this.cut = true;
    this.mode = 'camp'; this.hud.show('camp'); T.state({ doing: 'camp', land: -1, stop: 0, sums: 0 });
    await go(T.until(ready)); this.facing = false;
  }
  /** One island with friends: everyone does their own sums at each stop, waits for the others, and walks on together (plan 4.3). */
  async #trip(go) {
    const T = this.together, d = this.save.data, { gen, land } = T.plan; let i = T.plan.stop, late = i > 0 || [...T.friends.values()].some((f) => f.state?.gen === gen && f.state.doing !== 'camp');
    this.trip = { gen, land }; this.hud.root.classList.add('together'); await this.#travel(go, land);
    this.#dress(d.done); this.#place(STOPS_AT[i]); this.stops.forEach((s, k) => s.reset(k < i)); this.sparks.refill(() => true); this.sparks.setPacks([]); this.dragon.setEgg(false); this.cut = true;
    this.hud.show('play'); this.hud.hearts(purse(d)); this.mode = 'story'; this.hud.cheer(t('tGo')); this.sound.fanfare();
    const on = () => T.on && T.plan.gen === gen && T.plan.phase === 'trip';
    for (;;) {
      this.at = i;
      // Someone who comes late waits for the next stop, then goes along (plan 4.1).
      if (!on()) break;
      if (late || T.hasDone(i)) { late = false; T.state({ doing: 'wait', land, stop: i, sums: 0 }); } else { T.state({ doing: 'stop', land, stop: i, sums: 0 }); await this.#stop(go, i, true); if (!this.trip) return; T.done(i); }
      this.hud.show('play'); this.hud.hint(t('tWait')); this.hud.crew();
      await go(T.until((p) => p.gen !== gen || p.phase !== 'trip' || p.stop > i)); this.hud.hint('');
      if (!on()) break;
      this.hud.cheer(t('tGo')); this.dragon.jump();
      while (on() && i < T.plan.stop && i < PER_ISLAND - 1) { T.state({ doing: 'walk', land, stop: i, sums: 0 }); await this.#walk(go, i); i++; }
    }
    if (T.on && T.plan.gen === gen && T.plan.phase === 'boss') { T.state({ doing: 'stop', land, stop: PER_ISLAND - 1, sums: 0 }); await this.#bossTogether(go, land); await go(T.until((p) => p.gen !== gen || p.phase !== 'boss')); }
    this.trip = null; this.hud?.root?.classList.remove('together'); if (!T.on) return;
    this.sound.fanfare(); this.hud.confetti(); this.dragon.jump(); this.kid.jump(); this.hud.cheer(t('tDone')); await go(this.wait(3));
  }
  /** The leader picks the island on the map: only islands every player reached are open (plan 4.2). */
  pickTrip() {
    if (!this.together.leading) return; this.#stopStory(); this.#toWorld(this.land); this.world.set(this.together.reach * PER_ISLAND, false, this.land, true); this.picking = true;
    this.hud.labels(this.world.spots(this.camera, innerWidth, innerHeight)); this.hud.picking();
  }
  /** Something changed in the room: who is there, what they do, or the plan. */
  togetherChanged() { this.hud.crew(); }
  /** The room closed for this player: removed, full, ended, or the server can't be reached. */
  togetherClosed(why) { this.trip = null; this.hud?.root?.classList.remove('together'); this.home(); this.hud.roomClosed(why); }

  // ---- The boss dragon and the side quest
  /** Puts everyone on an island that was finished, at the end or the beginning of the path. */
  async #back(go, land, at) {
    await this.#travel(go, land); this.at = at; this.#dress(this.save.data.done); this.#place(STOPS_AT[at]); this.stops.forEach((s) => s.reset(true)); this.dragon.setEgg(false); this.cut = true;
    this.hud.show('play'); this.hud.hearts(purse(this.save.data)); this.hud.progress(null); this.mode = 'story'; await go(this.wait(0.6));
  }
  playBoss(land) { this.#story(async (go) => { await this.#back(go, land, PER_ISLAND - 1); await this.#boss(go, true); this.openWorld(); }); }
  /** Shape Island, the side quest of shape puzzles. It can be played as often as the child likes; only the first walk across pays. */
  playShapes() { this.#story(async (go) => { await this.#shapeIsland(go); this.openWorld(); }); }
  async #shapeIsland(go) {
    const d = this.save.data; d.shapes ??= { runs: 0 };
    if (this.land !== SHAPES) {
      this.hud.cover(t('flyTo', { land: t('shapeIsland') })); await go(new Promise((r) => setTimeout(r, 550)));
      try {
        this.#drop();
        this.land = SHAPES; this.island = new Island(SHAPE_LAND); this.scene = this.island.scene; this.stops = []; this.sparks = new Sparks(this.scene); for (const h of this.sparks.hearts) { h.taken = true; h.m.visible = false; } this.scene.add(this.dragon.group, this.kid.group); this.clothe(); this.resize();
      } finally { this.cut = true; this.hud.cover(null); }
    } else { this.scene = this.island.scene; this.scene.add(this.dragon.group, this.kid.group); }
    this.#dress(d.done); this.dragon.setEgg(false); this.board.hide(); this.hud.show('play'); this.hud.hearts(purse(d)); this.hud.progress(null);
    for (let first = true; ; first = false) {
      this.shapes = new ShapeRun(this); this.mode = 'shapes';
      if (first) await go(this.hud.talk(t('shapeHello'), t('ready')));
      await this.shapes.play(go, levelFor(d.shapes.runs));
      d.shapes.runs++; this.#earn(payExtra(d, 'shapes', 1)); this.save.write(); await go(this.wait(1.2));
      const again = await go(this.hud.talk(t('shapeDone'), t('again'), t('shapeBack'))); this.shapes.stop(); this.shapes = null;
      if (!again) return;
    }
  }
  /** Words of praise, for Shape Island and Challenge Island. */
  praise() { return this.#praise(); }
  earn(n) { this.#earn(n); }
  /** Challenge Island, the island where every big dragon lives. The child walks and flies there freely (src/challenge.js). */
  playChallenge() { this.#story(async (go) => { await this.#challengeIsland(go); this.openWorld(); }); }
  async #challengeIsland(go) {
    const d = this.save.data; d.challenge ??= { best: {} };
    if (this.land !== CHALLENGE || !this.cl) {
      this.hud.cover(t('flyTo', { land: t('clIsland') })); await go(new Promise((r) => setTimeout(r, 550)));
      try {
        this.#drop(); this.land = CHALLENGE; this.island = new Island(CHALLENGE_LAND); this.scene = this.island.scene; this.stops = []; this.sparks = new Sparks(this.scene); for (const h of this.sparks.hearts) { h.taken = true; h.m.visible = false; }
        this.cl = new ChallengeRun(this); this.scene.add(this.dragon.group, this.kid.group, this.board.group, this.clock.group, this.pic.group); this.clothe(); this.resize();
      } finally { this.cut = true; this.hud.cover(null); }
    } else { this.scene = this.island.scene; this.scene.add(this.dragon.group, this.kid.group, this.board.group, this.clock.group, this.pic.group); }
    this.#dress(d.done); this.dragon.setEgg(false); this.board.hide(); this.hud.show('play'); this.hud.hearts(purse(d)); this.hud.progress(null); this.at = 0; this.mode = 'challenge';
    await this.cl.play(go);
  }
  /** Challenge Island hands the dragon to the usual way of asking: it stands at `at` ({ x, z, yaw }), and `boss`, if there is one, stands still in front of it. */
  stageAt(at, boss = null) {
    this.frame = { x: at.x, z: at.z, yaw: at.yaw, s: 0 }; this.#place(0); this.at = 0; this.mode = 'story'; this.stage = true; this.facing = true; this.free = null; this.shift = 0; this.side = 0;
    this.eye.copy(this.camera.position); this.aim.copy(this.camera.position).add(this.camera.getWorldDirection(V(0, 0, 0)).multiplyScalar(12));
    this.boss = boss ? { d: boss, from: this.time, away: 0, still: true } : null; this.bossy = !!boss; this.learner.begin(null);
  }
  /** Asks the sums one by one, where the dragon stands. `label(k)` is the line over a sum, `boss` the name of who asks. Resolves to how many were right at the first try. */
  async sumsHere(go, qs, { boss = null, label = null, by = null } = {}) {
    const n = qs.length; let right = 0; this.hud.progress(0, n);
    for (const [k, q] of qs.entries()) {
      if (boss) Object.assign(q, { boss, help: q.pic ? Math.min(q.help, 1) : 0 }); if (label) q.label = label(k);
      const wrong = await this.#sum(go, q); this.mode = 'story'; if (!wrong) right++; this.hud.progress((k + 1) / n, n); this.hud.cheer(this.#praise()); this.sound.count(k + 2);
      if (by) { if (k % 2) by.jump(); else { by.chomp(); this.sparks.burst(by.mouth, 26, [[1, 0.45, 0.1], [1, 0.8, 0.2]], 1.6); } } this.kid.jump(); await go(this.wait(boss ? 1.2 : 0.7));
    }
    this.hud.progress(null); return right;
  }
  /** And back to walking freely. */
  unstage() { this.boss = null; this.bossy = false; this.stage = false; this.facing = false; this.frame = null; this.hud.ask(null); this.hud.talk(null); this.board.hide(); this.mode = 'challenge'; }
  playQuest(land) { this.#story(async (go) => { await this.#back(go, land, 0); await this.#quest(go); this.openWorld(); }); }
  /** At the end of an island a big, friendly dragon asks about everything that was done there. It helps along, so it cannot be lost, and the medal is won once. */
  async #boss(go, again = false) {
    const d = this.save.data, land = this.land, { name, color, hat } = BOSSES[land]; if ((d.boss ??= {})[land] && !again) return; this.facing = true;
    const B = (this.bigOne ??= new Dragon()); if (B.dressed !== land) { B.dressed = land; B.paint(color === this.painted ? 'gold' : color); B.setEgg(false); B.wear({ hat }); } Object.assign(B, { size: 1.75, wantSize: 1.75, wings: 1 }); this.scene.add(B.group); this.boss = { d: B, from: this.time, away: 0 };
    this.stage = this.bossy = true; this.free = null; this.sound.shimmer(); await go(this.wait(2.2)); this.sound.fanfare(); B.jump(); const n = 5;
    if (!(await go(this.hud.talk(t('bossAsk', { boss: name, n }), t('bossGo'), again ? '' : t('bossNo'))))) { this.boss.away = this.time; this.stage = this.bossy = false; await go(this.wait(1.6)); this.#bossGone(); return; }
    const lessons = LESSONS.slice(land * PER_ISLAND, (land + 1) * PER_ISLAND).sort(() => Math.random() - 0.5); this.hud.progress(0, n); let k = 0; this.learner.begin(null);
    for (const q of this.learner.mix(lessons, n)) {
      Object.assign(q, { boss: name, help: q.pic ? Math.min(q.help, 1) : 0 }); await this.#sum(go, q); this.mode = 'story'; this.hud.progress(++k / n, n); this.hud.cheer(this.#praise()); this.sound.count(k + 2);
      if (k % 2) B.jump(); else { B.chomp(); this.sparks.burst(B.mouth, 26, [[1, 0.45, 0.1], [1, 0.8, 0.2]], 1.6); } this.kid.jump(); await go(this.wait(1.3));
    }
    this.stage = false; d.boss[land] ??= dayKey(Date.now()); this.#earn(payExtra(d, `b${land}`, land)); this.save.write(); this.sound.fanfare(); this.hud.confetti(); B.jump(); this.dragon.jump(); this.hud.progress(null);
    await go(this.hud.medal(name)); this.boss.away = this.time; this.sound.shimmer(); await go(this.wait(1.4)); this.#bossGone();
  }
  #bossGone() { this.facing = false; if (this.boss) this.boss.d.group.removeFromParent(); this.boss = null; this.bossy = false; }
  /** The big dragon comes down from the sky, stands behind the others and flies off again. */
  #bossMoves(dt, T, p) {
    if (this.boss.still) { this.boss.d.update(dt, T, { speed: 0, turn: 0 }); return; } // a big dragon of Challenge Island, that stays where it lives
    const { d, from, away } = this.boss, down = smooth(0, 1.9, T - from), up = away ? smooth(0, 1.4, T - away) : 0, high = (1 - down) * 13 + up * 15; const at = this.wide ? [1.9, -7] : [-1.2, -7.5];
    d.flying = high > 0.3 ? 1 : 0; d.group.position.copy(this.#near(at[0] - (1 - down) * 9 + up * 11, 2.32 + high, at[1] - high * 0.5)); d.group.rotation.set(0, p.yaw + Math.PI + (this.wide ? 0.05 : -0.1), 0); d.update(dt, T, { speed: 0, turn: 0 });
  }
  /** Beat your own time: eight sums from this island that the child knows. It does not count for the report, and nothing is lost by being slow. */
  async #quest(go) {
    this.facing = true; const d = this.save.data, land = this.land, lessons = LESSONS.slice(land * PER_ISLAND, (land + 1) * PER_ISLAND), L = this.learner, n = SUMS, time = (s) => t(s < 60 ? 'sec' : 'minSec', { n: s < 60 ? s : s % 60, m: Math.floor(s / 60) }); d.quests ??= {};
    for (let first = true; ; first = false) {
      const old = d.quests[land]?.s; if (first) await go(this.hud.talk(old ? t('questTry', { time: time(old) }) : t('questAsk', { n }), t('ready')));
      for (const i of [0, 1, 2]) { this.hud.cheer(t('questSteady', {}, i)); this.sound.count(i * 2 + (i > 1 ? 3 : 0)); await go(this.wait(i > 1 ? 0.5 : 0.8)); }
      this.stage = true; const race = (this.race = { from: this.time, done: 0, of: n, best: old });
      for (const q of L.mix(lessons, n, true)) { Object.assign(q, { type: false, help: 0, race: true }); this.mode = 'ask'; await this.#dash(go, q); race.done++; this.sound.count(race.done); this.dragon.jump(); await go(this.wait(0.35)); }
      const s = Math.max(1, Math.round(this.time - race.from)); this.race = null; this.hud.race(null); this.stage = false; this.mode = 'story'; const best = !old || s < old; if (best) d.quests[land] = { s, day: dayKey(Date.now()), ...(old ? { was: old } : {}) };
      this.#earn(payExtra(d, `q${land}`, land)); this.save.write(); this.sound.fanfare(); if (best) this.hud.confetti(); this.kid.jump(); await go(this.wait(0.9));
      if (!(await go(this.hud.talk(old ? t(best ? 'questBest' : 'questNear', { time: time(s), old: time(old) }) : t('questFirst', { time: time(s) }), t('questAgain'), t('questDone'))))) return;
    }
  }
  /** One sum of the side quest. After a wrong pick the dragon thinks for a moment, so guessing is never the fast way. */
  #dash(go, q) {
    let wrong = 0; this.question = q; return go(new Promise((done) => {
      this.hud.ask(q, this.learner.choices(q), { help: () => {}, answer: (n) => {
        if (n === q.want) { this.question = null; this.wait(0.3).then(() => { this.hud.ask(null); done(wrong); }); return true; }
        wrong++; this.sound.hmm(); this.dragon.wonder(); this.hud.lock(true); this.hud.words(q.build ? t('makes', { n, goal: q.a }) : t('almost')); const run = this.run; this.wait(2.5).then(() => { if (run !== this.run) return; this.hud.lock(false); if (wrong > 1 && !this.save.data.hideAnswers) this.hud.point(q.want); }); return false;
      } }); this.hud.helpLabel(null);
    }));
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
    const d = this.save.data, all = this.land * PER_ISLAND + i, first = this.stops[i].kind === 'egg'; this.stage = false; this.sound.fanfare(); this.hud.confetti(); this.stops[i].finish();
    if (first) {
      this.dragon.hatch(); this.sparks.burst(this.#near(0, 2, 0), 40, undefined, 1.5); await go(this.wait(2.9)); this.dragon.jump();
      if (!d.name) { d.name = await go(this.hud.name()); this.save.write(); this.dragon.jump(); }
    } else this.dragon.jump();
    // A trip counts as progress only at the child's own next stop; any other stop gives a small reward for playing together (plan 4.5).
    if (this.trip && all !== d.done) { this.#earn(payTogether(d, dayKey(Date.now()))); this.save.write(); this.hud.show('play'); this.hud.cheer(t('outro', { name: d.name }, all)); await go(this.wait(2.2)); this.hud.progress(null); return; }
    const news = all + 1 > d.done; d.done = Math.max(d.done, all + 1); this.#reach(); this.dragon.wantSize = Math.max(this.dragon.wantSize, SIZE[Math.min(6, all + 1)]); 
    // A present is worn straight away. What was worn before is still in the wardrobe.
    const gift = i === PER_ISLAND - 1 && news && ITEMS.find((x) => x.gift === this.land); if (gift) delete d.wears[gift.slot]; this.clothe();
    this.#earn(payStop(d, all)); this.save.write(); this.hud.show('play'); if (!first) this.hud.cheer(t('outro', { name: d.name }, all)); await go(this.wait(2.2)); this.hud.progress(null);
  }
  /** One sum, with as much help as it takes. Resolves to the number of wrong picks. When parents hide the answers, a wrong pick never leads to the right one being shown. */
  #sum(go, q) {
    q.split = q.form === 'answer' && !q.pic ? split(q.op, q.a, q.b) : null; this.mode = 'ask'; this.hud.cheer(''); const hung = q.op === 't' || !!q.pic; if (q.help && !hung) this.board.set(q); else this.board.hide(); this.#boardSpot();
    q.stop = q.why === 'learn' && this.learner.course ? this.land * PER_ISLAND + this.at : -1; this.question = q; let tries = 0, wrong = 0, helped = false, asks = 0, hasty = 0, seen = this.time + (q.race ? 0 : SHOW_ANSWERS), counting = 0; const alone = !this.trip, known = this.learner.record(q.key)?.box >= 2, secret = this.save.data.hideAnswers === true, from = seen, given = [], waited = this.learner.waited(q);
    const showAll = () => { q.help = 2; if (hung) { this.hud.hang(q, !(secret && wrong)); this.hud.helpLabel(secret && wrong ? null : q.pic ? 'more' : 2); return; } this.hud.reveal(q); this.board.set(q); this.#boardSpot(); this.hud.helpLabel(secret && wrong ? null : 2); };
    const count = async () => {
      if (q.pic) { this.hud.hang(q, true); if (!secret) this.hud.point(q.want); return; } if (hung) { this.hud.hang(q, !secret); return; }
      if (q.form !== 'answer') { await this.wait(1.2); if (this.question === q && !secret) this.hud.point(q.want); return; }
      const my = ++counting, run = this.run, live = () => my === counting && run === this.run && this.mode === 'ask';
      await this.wait(q.op === '-' && q.a <= 20 ? 1.3 : 0.5);
      for (let i = 0; i < this.board.counted.length; i++) { if (!live()) return; const n = this.board.pulse(i); this.hud.words(String(n), true); this.sound.count(i); await this.wait(q.op === 'x' || this.board.steps?.[i] === 10 ? 0.75 : 0.42); }
      if (live() && tries > 1 && !secret) this.hud.point(q.answer);
    };
    // Bigger sums are worked out in small steps, after a slip or a question. For plus and minus, the first sum of a new kind offers it.
    const guide = () => {
      counting++; q.help = 2; q.guided = true; this.board.set(q); this.hud.guide(q, { step: (part) => this.board.focus(q, part), good: (i) => { this.sound.count(i * 3 + 2); this.dragon.chomp(); }, slip: () => { wrong++; this.sound.hmm(); this.dragon.wonder(); }, answer: on.answer }); this.#boardSpot();
    };
    // For plus and minus the child chooses how: splitting, the number line, or trying alone.
    const choose = () => { counting++; this.board.hide(); this.hud.ways(q, { split: guide, self: () => {}, other: choose, move: (n) => this.sound.count(n % 10) }); };
    const taught = (this.taught ??= new Set()), teach = q.split && q.tale === undefined && q.op !== 'x' && q.why === 'learn' && !taught.has(q.skill) && !this.learner.met(q.skill, (a, b) => split(q.op, a, b)); let on = null;
    return go(new Promise((done) => { this.hud.ask(q, this.learner.choices(q), on = {
      answer: (n) => {
        tries++;
        if (n !== q.want) {
          wrong++; if ((this.time - seen) * 1000 < HASTY) hasty++; seen = this.time; this.wait(0.3).then(() => { if (this.question === q) this.#offerFriend(q); });
          if (q.form === 'answer') given.push(n);
          this.sound.hmm(); this.dragon.wonder(); if (this.hud.guiding === 'line') { this.hud.words(t('lineEnd')); return false; } if (q.split && alone) { taught.add(q.skill); (q.op === 'x' ? guide : choose)(); return false; } if (hung) { if (q.pic) q.help = 2; this.hud.hang(q, !secret); this.hud.helpLabel(secret ? null : q.pic ? 'more' : 2); this.hud.words(q.build ? t('makes', { n, goal: q.a }) : t('retry')); if (q.pic && tries > 1 && !secret) this.hud.point(q.want); return false; } if (q.help < 2) showAll(); else if (tries === 1) { this.hud.reveal(q); this.board.set(q); } this.#boardSpot(); if (secret) { counting++; this.hud.helpLabel(null); this.hud.words(t('retry')); return false; }
          this.hud.words(t(tries > 1 ? 'together' : 'retry')); if (tries > 1) count(); return false;
        }
        if (q.friend) { helped = true; this.together.thank(q.friend.slot, q.friend.id, q.friend.pick === q.want); } this.hud.friendButton(false);
        counting++; this.question = null; const ms = (this.time - from) * 1000, slow = this.learner.slow(q, { tries, helped, ms }), quick = this.learner.solved(q, { tries, helped, ms }); this.history.answer(q, { tries, helped, ms, given, waited, slow, friend: !!q.friend }); this.energy.note({ wrong, hasty, asked: asks > 0, ms, slow, known, pace: q.form === 'answer' ? this.history.pace(q.skill) : null }); this.save.write();
        this.sound.heart(this.learner.streak, quick); this.dragon.jump(); this.kid.jump(); this.sparks.burst(this.dragon.inEgg ? this.#near(0, 2.5, 1) : this.dragon.mouth, 12);
        this.wait(q.guided ? 1.5 : 0.75).then(() => { this.hud.ask(null); this.board.hide(); done(q.friend ? Math.max(wrong, WRONGS + 1) : wrong); }); return true;
      },
      help: () => { helped = true; asks++; if (q.split && alone) { taught.add(q.skill); (q.op === 'x' ? guide : choose)(); return; } if (q.help < 2 && !(q.op === 'o' && q.a > 5)) showAll(); else count(); }, // two things on the scales leave nothing to explain
    }); if (teach && alone) { on.help(); asks = 0; } }));
  }
  // ---- Ask a friend (plan 4.3): after a first wrong pick on a trip, a friend who reached the island the sum comes from can be asked.
  #offerFriend(q) {
    const T = this.together; if (!this.trip || !T.on || this.friendAsked >= 2 || q.friendTried || q.boss) return;
    const sum = this.hud.sumText(q), choices = this.hud.choicesNow(), at = LESSONS.findIndex((l) => [l.skill].flat().includes(q.skill)), land = Math.max(0, Math.floor(at / PER_ISLAND));
    if (!sum || !choices.length || !T.helpers(land).length) return;
    this.hud.friendButton(true); this.friendAsk = async () => {
      this.friendAsk = null; this.hud.friendButton(false); q.friendTried = true; this.friendAsked++; this.hud.words(t('friendAsking'));
      const got = await T.askFriend(land, sum, choices); if (this.question !== q) return;
      if (got) { q.friend = got; this.hud.words(t('friendSays', { name: got.name, n: got.pick })); } else { this.hud.words(t('friendNobody')); this.hud.onHelp?.(); }
    };
  }
  /** A friend asks this child about a sum: their own sums wait until they answer. Resolves to the pick, or null for "I don't know". */
  async friendAsks(name, sum, choices) {
    const was = this.paused; this.paused = true; this.sound.shimmer();
    try { const v = await this.hud.friendPrompt(name, sum, choices); return v === '' || v === undefined ? null : +v; } finally { this.paused = was; }
  }
  friendThanked(right) { if (!right) return; this.#earn(payTogether(this.save.data, dayKey(Date.now()))); this.save.write(); this.hud.cheer(t('friendThanks')); this.sound.fanfare(); }
  /** The boss of the island asks everyone in turns: 3 questions for each child, at their own level. One power bar, and everyone wins together (plan 4.4). */
  async #bossTogether(go, land) {
    const T = this.together, d = this.save.data, { gen } = T.plan, { name, color, hat } = BOSSES[land]; this.facing = true; this.hud.show('play');
    const B = (this.bigOne ??= new Dragon()); if (B.dressed !== land) { B.dressed = land; B.paint(color === this.painted ? 'gold' : color); B.setEgg(false); B.wear({ hat }); } Object.assign(B, { size: 1.75, wantSize: 1.75, wings: 1 }); this.scene.add(B.group); this.boss = { d: B, from: this.time, away: 0 };
    this.stage = this.bossy = true; this.free = null; this.sound.shimmer(); await go(this.wait(2.2)); this.sound.fanfare(); B.jump(); this.hud.cheer(t('bossAll', { boss: name }));
    const mine = LESSONS.slice(land * PER_ISLAND, Math.min((land + 1) * PER_ISLAND, d.done + 1)); this.learner.begin(null); let asked = -1;
    for (;;) {
      const p = T.plan; if (!T.on || p.gen !== gen || p.phase !== 'boss' || p.k >= p.of) break; this.hud.progress(1 - p.k / p.of, p.of);
      if (p.turn === T.slot && asked !== p.k) {
        asked = p.k; this.hud.watch(null); const k = p.k, q = this.learner.mix(mine.length ? mine : [LESSONS[Math.min(d.done, LESSONS.length - 1)]], 1)[0];
        Object.assign(q, { boss: name, help: q.pic ? Math.min(q.help, 1) : 0, label: t('bossTurn', { name: d.name ?? '' }) }); const solving = this.#sum(go, q);
        T.bossAsk(k, this.hud.sumText(q), this.hud.choicesNow()); await solving; T.bossDone(k, q.want);
        this.mode = 'story'; this.hud.cheer(this.#praise()); B.chomp(); this.sparks.burst(B.mouth, 26, [[1, 0.45, 0.1], [1, 0.8, 0.2]], 1.6); this.kid.jump(); await go(this.wait(1.2));
      } else {
        if (p.turn !== T.slot) this.#watchTurn();
        await go(T.until((x) => x.gen !== gen || x.phase !== 'boss' || x.k !== p.k || x.turn !== p.turn));
        if (this.shownAnswer) { this.shownAnswer = false; await go(this.wait(1.8)); } // the right answer stays a moment before the next turn
      }
    }
    this.hud.watch(null); this.stage = false; const won = T.plan.gen === gen && T.plan.phase === 'boss' && T.plan.k >= T.plan.of;
    if (won) { this.hud.progress(0, T.plan.of); this.#earn(payBossTogether(d, land)); this.save.write(); this.sound.fanfare(); this.hud.confetti(); B.jump(); this.dragon.jump(); this.kid.jump(); this.hud.cheer(t('bossAllWin', { boss: name })); await go(this.wait(3.5)); }
    this.boss.away = this.time; this.sound.shimmer(); await go(this.wait(1.4)); this.#bossGone(); this.hud.progress(null);
  }
  /** Whose turn it is with the boss, and their question once it is asked. Wrong picks are never sent, so nobody looks wrong in front of friends. */
  #watchTurn(answer = null) {
    const T = this.together, p = T.plan, who = T.people.find((x) => x.slot === p.turn); if (p.phase !== 'boss' || !who || who.me) { this.hud.watch(null); return; }
    const a = T.asking?.slot === p.turn && T.asking.k === p.k ? T.asking : null; this.hud.watch({ name: who.name, sum: a?.sum ?? '', choices: a?.choices ?? [], answer });
  }
  bossAsked() { if (this.trip || this.boss) this.#watchTurn(); }
  bossSolved(slot, m) { if (slot === this.together.slot || !this.boss) return; this.#watchTurn(m.answer); this.shownAnswer = true; this.sound.heart(3, true); this.boss.d.chomp(); this.hud.cheer(this.#praise()); }
  /** The bow and arrow puzzle: shoot the number that is missing, or both once the child is ahead and makes no mistakes. Resolves to the number of wrong shots once it is solved. */
  async #shoot(go, lesson) {
    const d = this.save.data, ahead = d.bow >= CLEAN && !this.learner.misses, p = puzzle(lesson, (id) => ahead && this.learner.level(id) >= READY), how = t(p.slots === 1 ? 'aimOne' : 'aim'), A = this.archery, at = this.#on(this.s); let hit = [], slips = 0, secret = d.hideAnswers === true, helped = false;
    A.group.position.copy(this.#near(this.wide ? BESIDE.x : 0, 0, 0)); A.group.rotation.y = at.yaw; this.mode = 'shoot'; this.sound.shimmer(); A.set(p.numbers, this.wide);
    const numbers = () => hit.map((i) => p.numbers[i]), show = (state) => this.hud.shoot(p, numbers(), state);
    const hint = () => { let way = solution(p, hit); if (!way) { hit = []; A.again(); show(); way = solution(p); } A.glow([way.find((i) => !hit.includes(i))]); this.hud.words(t('fits')); };
    show(); this.hud.words(how); this.hud.onHelp = () => { if (!A.busy && hit.length < p.slots) { helped = true; hint(); } };
    await go(new Promise((done) => { this.fire = async (which) => {
      if (A.busy || this.paused || hit.length >= p.slots || hit.includes(which)) return; this.sound.tap(); const i = await go(A.shoot(which));
      if (i < 0) { this.hud.words(t('missed2')); return; }
      hit.push(i); A.glow(null); this.sparks.burst(A.spot(i), 16); this.sound.count(hit.length * 3); show(); this.hud.words('');
      if (hit.length < p.slots) return;
      const made = worth(p, numbers()); if (made === p.goal) { show('right'); done(); return; }
      show('wrong'); this.sound.hmm(); this.dragon.wonder(); this.hud.words(t('makes', { n: made, goal: p.goal })); await go(this.wait(2.2)); hit = []; slips++; A.again(); show(); if (slips > 1 && !secret) hint(); else this.hud.words(how);
    }; }));
    d.bow = slips || helped ? 0 : (d.bow ?? 0) + 1;
    this.fire = null; this.sound.heart(3, true); this.dragon.jump(); this.kid.jump(); this.hud.onHelp = null; await go(this.wait(0.7)); A.leave(); this.hud.cheer(this.#praise()); await go(this.wait(0.7)); this.hud.ask(null); A.clear(); this.mode = 'story'; return slips;
  }
  #earn(n) { if (!n) return; this.save.data.hearts += n; this.hud.hearts(purse(this.save.data), true); }
  async #walk(go, i) {
    this.mode = 'walk'; this.hud.show('play'); this.hud.progress(null); this.lat = this.target = 0; this.hud.hint(this.sparks.left(i) ? t('steer', {}, this.outfit.charm) : '');
    await go(new Promise((done) => { this.leg = { to: STOPS_AT[i + 1], done }; })); this.hud.hint(''); this.save.write();
  }
  /** Sums from earlier days. The dragon is hungry for exactly these. */
  async #snack(go) {
    const d = this.save.data, name = d.name, n = 6, from = this.#landOf(d.done) * PER_ISLAND; await this.#travel(go, this.#landOf(d.done)); this.at = Math.min(d.done - from, 5);
    this.#dress(d.done); this.#place(STOPS_AT[this.at]); this.stops.forEach((s, i) => s.reset(from + i < d.done)); this.cut = true; this.dragon.setEgg(false); this.learner.begin(null, 6, before(d.done)); this.stage = true; this.facing = true; // no obstacle here, so the dragon keeps looking at the child
    this.hud.show('play'); this.hud.hearts(purse(d)); this.hud.progress(0, n); this.mode = 'story'; await go(this.wait(0.4)); await this.#morning(go); await go(this.hud.talk(`${t('snack', { name })} ${t('snackSub')}`, t('ready')));
    for (let i = 0; i < n; i++) { const q = this.learner.nextReminder(); if (!q) break; const wrong = await this.#sum(go, q); this.#earn(payReview(d, dayKey(Date.now()), false, wrong)); this.save.write(); this.mode = 'story'; this.dragon.chomp(); this.hud.cheer(this.#praise()); this.hud.progress((i + 1) / n, n); await go(this.wait(1.1)); }
    this.sound.fanfare(); this.hud.confetti(); this.dragon.jump(); this.#earn(payReview(d, dayKey(Date.now()), true)); this.save.write(); await go(this.wait(2)); this.facing = false;
  }
  async #fly(go) {
    this.mode = 'fly'; this.flight = 0; this.hud.show('play'); this.hud.progress(null); this.sound.fanfare(); await go(this.wait(11));
    this.hud.confetti(); this.sound.fanfare(); return go(this.hud.finish(this.land));
  }

  // ---- Moving things
  #dress(done) { const w = Math.max(done, this.save.data.done) >= PER_ISLAND ? 1 : 0.4, size = SIZE[Math.min(6, done)]; Object.assign(this.dragon, { size, wantSize: size, wings: w, flying: 0 }); this.kid.group.scale.setScalar(1); this.clothe(); }
  #place(s) { this.s = s; this.lat = this.target = 0; this.speed = 0; this.turn = 0; this.flight = null; this.face = this.mode === 'title' ? 1 : 0; this.kid.ride = this.glide = 0; this.kidSide = 1; }
  /** A place on the path, as onPath gives it. On Challenge Island there is no path: there `frame` is a straight one, through the spot where the dragon stands and the way it looks. */
  #on(s, side = 0) { const f = this.frame; if (!f) return onPath(s, side); const u = s - f.s, c = Math.cos(f.yaw), n = Math.sin(f.yaw); return { x: f.x - n * u + c * side, y: GROUND, z: f.z - c * u - n * side, yaw: f.yaw }; }
  /** A point near the dragon, in the frame of the path. */
  #near(x, y, z) { const p = this.#on(this.s), c = Math.cos(p.yaw), s = Math.sin(p.yaw); return V(p.x + x * c + z * s, p.y + y, p.z - x * s + z * c); }
  /** On the start screen and in the wardrobe, everyone stands still and looks at the player. */
  get calm() { return ['title', 'dress', 'world'].includes(this.mode); }
  /** Whether the clock or a picture hangs beside the dragon now. */
  get hung() { return this.clock.on || this.pic.on; }
  get wide() { return innerWidth > innerHeight; }
  #clockSpot() { for (const c of [this.clock, this.pic]) { const p = this.#on(this.s), [size, x, y, turn] = CLOCK[this.wide ? 'wide' : 'tall']; c.size = size; c.group.position.copy(this.#near(x, y, -0.8)); c.group.rotation.y = p.yaw + turn; } }
  #boardSpot() {
    const b = this.board, d = this.dragon, p = this.#on(this.s); b.group.rotation.y = p.yaw;
    const fit = this.wide ? Math.min(1, BESIDE.w / b.w, BESIDE.h / b.h) : 1; b.group.scale.setScalar(fit);
    b.low = this.wide ? 1 : d.inEgg ? 2.9 : 4.3 * d.size + d.tall; b.group.position.copy(this.#near(this.wide ? BESIDE.x : 0, b.low + (b.h * fit) / 2, -1.6));
  }
  #input() {
    const el = this.renderer.domElement, ray = new THREE.Raycaster(); let id = null, x = 0;
    const aim = (e) => { ray.setFromCamera(new THREE.Vector2((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2), this.camera); this.archery.aim(ray.ray); };
    el.addEventListener('pointerdown', (e) => { if (id !== null) return; id = e.pointerId; x = e.clientX; el.setPointerCapture(id); this.sound.start(); if (this.fire) { if (!this.archery.busy) { this.archery.aiming = true; aim(e); } } else if (this.calm && !this.dragon.inEgg) { this.dragon.jump(); this.kid.jump(); this.sound.shimmer(); } else if (this.dragon.inEgg) this.dragon.wobble = 1; });
    el.addEventListener('pointermove', (e) => { if (e.pointerId !== id) return; if (this.mode === 'walk') this.target += ((e.clientX - x) / Math.min(innerWidth, 560)) * 13; else if (this.archery.aiming) aim(e); else if (this.mode === 'ask' && this.pic.on) this.pic.slide((e.clientX - x) / this.pic.unit(this.camera)); x = e.clientX; });
    for (const n of ['pointerup', 'pointercancel']) el.addEventListener(n, (e) => { if (e.pointerId !== id) return; id = null; if (this.pic.on) this.pic.slide(0, true); if (!this.archery.aiming) return; this.archery.aiming = false; if (n === 'pointerup') this.fire?.(); });
    addEventListener('keydown', (e) => { this.keys.add(e.key); if (this.fire && /^[1-6]$/.test(e.key)) this.fire(e.key - 1); }); addEventListener('keyup', (e) => this.keys.delete(e.key));
    document.addEventListener('visibilitychange', () => { this.sound.setHidden(document.hidden); if (document.hidden) this.pause(); });
  }
  step(dt) {
    if (this.paused) dt = 0;
    if (!this.calm && dt) { this.unsaved = (this.unsaved ?? 0) + dt; if (this.unsaved > 5) { this.history.played(this.unsaved); this.energy.played(this.unsaved); this.unsaved = 0; } }
    if (this.mini) { this.mini.update(dt); this.mini?.draw(); }
    this.time += dt; const T = this.time, d = this.dragon, g = d.group;
    const due = this.timers.filter((x) => x.at <= T); if (due.length) { this.timers = this.timers.filter((x) => x.at > T); due.forEach((x) => x.done()); }
    if (this.mode === 'world') { d.size = 1.45; this.world.update(dt, T, d, this.kid, this.#rides); this.world.look(this.camera); this.hud.moveLabels(this.world.spots(this.camera, innerWidth, innerHeight)); return; }
    if (this.mode === 'shapes') { this.shapes?.update(dt, T); this.island.update(T, g.position, this.camera); return; }
    if (this.cl) { this.cl.scenery(dt, T); if (this.mode === 'challenge') { this.cl.update(dt, T); this.island.update(T, g.position, this.camera); return; } }
    if (this.mode === 'walk') {
      const k = this.keys, dir = (k.has('ArrowRight') || k.has('d') ? 1 : 0) - (k.has('ArrowLeft') || k.has('a') ? 1 : 0), left = this.leg ? this.leg.to - this.s : 0;
      const bridge = smooth(5, 0, Math.max(RIVER[0] - 1 - this.s, this.s - RIVER[1] - 1)), lim = lerp(3.4, 1.7, clamp(bridge, 0, 1));
      this.target = clamp(this.target + dir * 7 * dt, -lim, lim); if (left < 9) this.target = damp(this.target, 0, 3, dt);
      this.speed = damp(this.speed, clamp(left * 1.6, 0, this.finding ? 5 : 8.5), 3, dt); this.s += this.speed * dt; const was = this.lat; this.lat = damp(this.lat, this.target, 7, dt); this.turn = damp(this.turn, dt ? clamp((this.lat - was) / dt / 7, -1, 1) : 0, 8, dt);
      const got = this.sparks.collect(g.position); if (got.length) { this.#earn(got.reduce((n, h) => n + payPath(this.save.data, this.land * PER_ISLAND + h.leg, h.i), 0)); this.streak = T - (this.last ?? 0) < 0.9 ? this.streak + 1 : 0; this.last = T; this.sound.heart(this.streak, false); this.hud.hint(''); }
      const pack = this.sparks.open(this.s); if (pack) this.#found(pack);
      if (this.leg && left < 0.15) { const { done } = this.leg; this.leg = null; done(); }
    } else { this.speed = damp(this.speed, 0, 8, dt); this.turn = damp(this.turn, 0, 8, dt); this.lat = damp(this.lat, 0, 4, dt); }
    d.size = damp(d.size, d.wantSize, 2, dt);
    // The dragon turns to the child for a question, and to the path for everything else.
    const ask = this.mode === 'ask'; this.face = damp(this.face, this.finding ? 0 : ask || this.facing || d.shell.visible || this.calm || (this.mode === 'story' && this.stops[this.at ?? 0]?.wantOpen) ? 1 : 0, 6, dt);
    const p = this.#on(this.s, this.lat), stand = ask && this.board.show ? 1 : 0; this.side = damp(this.side ?? 0, stand, 5, dt);
    const kid = this.kid.group.visible, still = this.cut ? 1 : 1 - Math.exp(-5 * dt), aside = this.mode === 'shoot' && !this.wide ? -2.3 : kid && (this.calm || (ask && !stand && !this.wide)) ? (ask && this.hung ? -1.5 : -1.1) : 0; this.shift = lerp(this.shift, aside, still);
    const home = this.#near(this.shift - (this.wide ? 0 : 1.5 * this.side), 0, (this.wide ? 0 : 1.2) * this.side);
    if (this.mode === 'fly') {
      this.flight += dt; const f = this.flight, up = smooth(0.4, 3, f), a = Math.max(0, f - 1) * 0.62, r = 20 * smooth(0, 4, f), c = this.#near(0, 0, -12); d.flying = up;
      const at = (q) => V(c.x + Math.sin(q) * r, 2.2 + up * (13 + Math.sin(T) * 1.2), c.z + 12 - (1 - Math.cos(q)) * r); const now = at(a), then = at(a + 0.05);
      g.position.copy(now); g.rotation.set(0, lerp(g.rotation.y, Math.atan2(-(then.x - now.x), -(then.z - now.z)), 1), -0.25 * up);
      if (this.outfit.trail) this.sparks.trail(this.outfit.trail, g.position, T, dt);
    } else {
      // Once the dragon can fly, it glides low over the path instead of walking.
      const wings = this.save.data.done >= PER_ISLAND && !d.inEgg; this.glide = damp(this.glide, wings && this.mode === 'walk' && this.leg && this.leg.to - this.s > 7 ? 1 : 0, 3, dt);
      d.flying = Math.max(this.glide * 0.6, this.calm && wings ? 0.25 : 0);
      g.position.set(home.x + (p.x - this.#on(this.s).x), 2.32 + this.glide * (1.1 + Math.sin(T * 2) * 0.12), home.z + (p.z - this.#on(this.s).z)); g.rotation.set(0, p.yaw + this.face * (Math.PI - (this.calm || !this.wide ? 0.25 : -0.35) * 1) - this.turn * 0.6, 0);
      if (this.finding) { const e = this.#on(this.finding); g.position.set(e.x, 2.32, e.z); g.rotation.set(0, e.yaw + Math.PI - 0.25, 0); } // the egg waits on the path while the child walks up to it
    }
    // Over the river: hopping from stone to stone, or gliding high.
    const over = this.stops[3], wet = this.mode === 'walk' ? clamp((Math.min(this.s - RIVER[0] + 2.5, RIVER[1] + 2.5 - this.s)) / 2.5, 0, 1) : 0; this.leap = wet * (over?.hop ? Math.abs(Math.sin((this.s - RIVER[0]) * 1.12)) * 0.95 : over?.air ? 1.9 : 0); g.position.y += this.leap;
    if (this.outfit.trail && (this.mode === 'walk' || (this.mode === 'dress' && this.look === 'more'))) this.sparks.trail(this.outfit.trail, V(g.position.x, g.position.y + 0.8, g.position.z), T, dt);
    if (this.trick) { // A flip, a spin or a fountain of fire.
      const u = clamp((T - this.trick.from) / 2, 0, 1), e = smooth(0, 1, u), up = Math.sin(u * Math.PI); g.position.y += up * 3.2; d.flying = Math.max(d.flying, up * 0.4);
      if (this.trick.kind === 0) g.rotation.x = -e * Math.PI * 2; else if (this.trick.kind === 1) g.rotation.y += e * Math.PI * 4; else { g.rotation.y += Math.PI * smooth(0, 0.2, u) * (1 - smooth(0.8, 1, u)); d.chew = 0.5; if (dt) this.sparks.burst(d.mouth, 3, [[1, 0.45, 0.1], [1, 0.8, 0.2]], 1.3); }
    }
    if (this.visitor) { const m = this.visitor, u = T - m.userData.from, stay = !!m.userData.stay, x = u < 1.5 ? lerp(-9, 0.6, smooth(0, 1.5, u)) : stay || u < 3 ? 0.6 : lerp(0.6, 10, smooth(3, 4.2, u)), run = u < 1.5 || (!stay && u > 3); m.position.copy(this.#near(x, Math.abs(Math.sin(u * (run ? 11 : 6))) * (run ? 0.35 : 0.8), -4.5)); m.rotation.y = p.yaw + (run ? 1.2 : 0.4 + smooth(1.8, 2.8, u) * 6.283); m.scale.setScalar(1.25); }
    d.update(dt, T, { speed: this.speed * (1 - this.glide), turn: this.turn }); if (kid) this.#kid(dt, T, p, ask, stand, still);
    this.stops.forEach((s, i) => { s.group.visible = Math.abs(STOPS_AT[i] - this.s) < 130; if (s.group.visible) s.update(dt, T); });
    if (this.archery.on) this.archery.update(dt, T, this.archery.group.worldToLocal(this.kid.group.position.clone()).add(V(0, 2.6, 0.45)));
    if (this.together.on) this.#friends(dt, T);
    this.#clockSpot(); this.clock.update(dt, T); this.pic.update(dt, T); this.#tick(); if (this.boss) this.#bossMoves(dt, T, p); if (this.race) this.hud.race(this.race.done / this.race.of, T - this.race.from, this.race.best); this.board.update(dt, T); this.#look(dt || 0.016); this.island.update(T, g.position, this.camera); this.sparks.update(dt, T, this.s, this.mode === 'walk');
  }
  /** Friends' dragons, their name tags, and where this dragon is for them. */
  #friends(dt, T) {
    const X = this.together, show = ['camp', 'story', 'ask', 'walk', 'shoot', 'fly'].includes(this.mode) && !this.mini && (this.mode === 'camp' || !!this.trip);
    if (this.mode === 'walk') X.pose(this.s, this.lat, this.glide);
    X.update(dt, T, { show, walking: this.mode === 'walk', s: this.s, at: (s, side) => this.#on(s, side), near: (x, y, z) => this.#near(x, y, z), yaw: this.#on(this.s).yaw, wide: this.wide });
    this.hud.tags(show ? X.tags(this.camera, innerWidth, innerHeight, this.dragon) : []);
  }
  /** The child stands or walks next to the dragon, and sits on its back when it flies. */
  #kid(dt, T, p, ask, stand, still) {
    const { kid, dragon: d } = this, walking = this.mode === 'walk', beside = this.wide && !walking && !this.calm;
    if (walking) { // Keep to the free side of the path, and go behind the dragon to change sides or cross the bridge.
      if (this.lat > 0.9) this.kidWant = -1; else if (this.lat < -0.9) this.kidWant = 1;
      const bridge = this.s > RIVER[0] - 7 && this.s < RIVER[1] + 4; this.kidSide = damp(this.kidSide, bridge ? 0 : this.kidWant ?? 1, 3, dt);
    } else { this.kidWant = beside ? -1 : 1; this.kidSide = damp(this.kidSide, this.kidWant, 3, dt); }
    const to = walking && this.finding ? V(this.lat + 1.9, 0, 0) : walking ? V(this.lat + 2.3 * this.kidSide, 0, 1.6 + 1.7 * (1 - Math.abs(this.kidSide))) : this.mode === 'shoot' ? V(this.wide ? BESIDE.x - 0.4 : 1.5, 0, 1.2) : this.calm ? V(1.75, 0, 1) : beside ? V(BESIDE.kid, 0, 1.5) : ask ? V(1.75, 0, 1.6) : V(2.4, 0, 1.4);
    this.kidAt.lerp(to, walking ? 1 - Math.exp(-9 * dt) : still);
    const g = this.#near(this.kidAt.x, 0, this.kidAt.z); g.y = 2.32 + (this.leap ?? 0); d.group.updateMatrixWorld(true);
    const seat = { p: d.seat.getWorldPosition(V(0, 0, 0)), q: d.seat.getWorldQuaternion(new THREE.Quaternion()) }; seat.q.multiply(new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), d.flying * 0.4));
    this.aims = damp(this.aims ?? 0, this.mode === 'shoot' ? 1 : 0, 6, dt);
    kid.update(dt, T, { speed: this.speed, aims: this.aims, ground: spot(g, p.yaw + this.face * (Math.PI + (beside ? -0.35 : 0.2)) - this.turn * 0.6 * (1 - this.face)), seat, riding: this.mode === 'fly' || (walking && this.glide > 0.02 && this.leg && this.leg.to - this.s > 4) });
  }
  #look(dt) {
    const w = innerWidth, h = innerHeight, tan = Math.tan((this.camera.fov * Math.PI) / 360), [cr, cb] = this.hud.covered(), m = this.mode, g = this.dragon.group.position, kid = this.kid.group.visible;
    let eye, aim, off = [0, 0], rate = 3;
    if (this.wide && this.stage && (m === 'ask' || m === 'story')) {
      // One view for the questions, the picture board and what happens on the path, so nothing jumps to and fro.
      if (cr || cb) this.free = [cr, cb]; const [r, b] = this.free ?? [0, 0], clock = this.hung || hangs(this.land * PER_ISLAND + this.at) || this.bossy, top = clock ? 12 : 40, W = w - r, H = Math.max(160, h - b - top), x0 = BESIDE.kid - (clock ? 1.2 : 1.7), x1 = clock ? 11 : BESIDE.x + BESIDE.w / 2 + 0.2, y1 = clock ? 10.4 : 6.4;
      const D = Math.max((y1 + 0.3) / 2 / tan / (H / h), (x1 - x0) / 2 / (tan * (w / h)) / (W / w)) + 0.4, cx = (x0 + x1) / 2, cy = (y1 - 0.3) / 2;
      eye = this.#near(cx + D * 0.3, cy + D * 0.27, D * 0.93); aim = this.#near(cx, cy, 0); off = [r / 2, h / 2 - (top + H / 2)]; rate = 4;
    } else if (m === 'ask') {
      // Fit the dragon and the board into the part of the screen the buttons leave free.
      const b = this.board, on = b.show, W = w - cr; let top = 84, H = Math.max(160, h - cb - top);
      let x0 = on ? Math.min(-3.3, -(b.w / 2 + 0.2)) : kid ? -3.3 : -2.6, x1 = on ? Math.max(b.w / 2 + 0.2, kid ? 2.5 : 0) : 2.6, y0 = -0.3, y1 = on ? b.low + b.h + 0.2 : 4.6;
      if (this.boss && !on) { x0 = -4.4; x1 = 3.2; y1 = 7.6; }
      if (this.hung) { x0 = -5.7; x1 = 5.9; y0 = -1; y1 = 17.2; top = 26; H = h - cb - top; }
      const D = Math.max((y1 - y0) / 2 / tan / (H / h), (x1 - x0) / 2 / (tan * (w / h)) / (W / w)) + 1.6, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
      eye = this.#near(cx, cy + D * 0.06, D); aim = this.#near(cx, cy, 0); off = [cr / 2, h / 2 - (top + H / 2)]; rate = 4;
    } else if (m === 'shoot') {
      const wide = this.wide, top = wide ? 10 : 84, W = w - cr, H = Math.max(160, h - cb - top), x0 = wide ? -3 : -4.2, x1 = wide ? 9.6 : 4.2, y1 = wide ? 10.8 : 12.1, D = Math.max(y1 / 2 / tan / (H / h), (x1 - x0) / 2 / (tan * (w / h)) / (W / w)) + 0.5, cx = (x0 + x1) / 2;
      eye = this.#near(cx, y1 / 2, D); aim = this.#near(cx, y1 / 2, 0); off = [cr / 2, h / 2 - (top + H / 2)]; rate = 4;
    } else if (m === 'story') {
      const far = this.wide ? 1 : 1.5, open = this.stops[this.at]?.wantOpen, close = this.land === 0 && this.at === 0;
      eye = this.boss ? this.#near(1, 5, 12.5 * far) : close ? this.#near(1.5, 4, 10.5 * far) : open ? this.#near(3.4, 4.2, 9.5 * far) : this.#near(6.2, 6.2, 9.5 * far); aim = this.boss ? this.#near(-0.5, 3.6, -1) : close ? this.#near(0, 1.9, 0) : open ? this.#near(this.stops[this.at].aim ?? 0, 2.4, -1) : this.#near(this.stops[this.at]?.aim ?? 0.4, 1.4, this.at === 5 ? -5 : -6); off = [cr / 2, cb / 2 * 0.8];
    } else if (m === 'camp') { // Everyone in the camp fits between the title and the buttons: friends stand beside and behind the dragon.
      const [a, b] = this.hud.campGap(), mw = 7.4, mh = 3.4, D = Math.max(10, mh / tan / ((b - a) / h) + 1, mw / (tan * (w / h)) + 1), s = Math.sin(this.time * 0.2) * 0.8;
      eye = this.#near(s + 1, 4.2, D - 3); aim = this.#near(0, 2.4, -3); off = [0, h / 2 - (a + b) / 2]; rate = 3;
    } else if (m === 'walk') { const b = this.#on(this.s - 9.5, this.lat * 0.5), a = this.#on(this.s + 9, this.lat * 0.4); const far = this.wide ? 1 : 1.35; eye = V(lerp(a.x, b.x, far), 7.1 * (this.wide ? 1 : 1.12) + this.glide * 1.8, lerp(a.z, b.z, far)); aim = V(a.x, 2.6, a.z); rate = 5; }
    else if (m === 'fly') { // Stays close, so the child can be seen riding while the island turns below.
      const f = smooth(0, 2.5, this.flight), far = this.wide ? 1 : 1.35, e = this.#near(lerp(5, 7, f) * far, 0, lerp(11, 13, f) * far).sub(this.#near(0, 0, 0)); eye = g.clone().add(e); eye.y += lerp(2, 5.5, f); aim = g.clone(); aim.y += 1.6; rate = 4; }
    else { // Keep the dragon in the gap between the title and the buttons.
      // The wardrobe looks at whoever is being dressed: [middle x, y, half the width, half the height].
      const [a, b, r = 0] = this.hud.gap(), s = Math.sin(this.time * 0.25) * 1.2, [mx, my, mw, mh] = m === 'dress' && this.look === 'kid' ? [1.5, 1.45, 1.7, 1.75] : m === 'dress' && this.look === 'dragon' ? [-0.9, 2.35 + this.dragon.tall / 2, 2.5, 2.7 + this.dragon.tall / 2] : [0, 2.1, kid ? 3 : 2.4, 2.5];
      const D = Math.max(m === 'dress' ? 5 : 9.6, mh / tan / ((b - a) / h) + 1, mw / (tan * ((w - r) / h)) + (kid ? 1 : 0)); eye = this.#near(mx + s - 1, my + 1.3, D); aim = this.#near(mx, my, 0); off = [r / 2, h / 2 - (a + b) / 2]; }
    const cut = this.cut; this.cut = false; const k = cut ? 1 : 1 - Math.exp(-rate * dt);
    this.eye.lerp(eye, k); this.aim.lerp(aim, k); this.off = this.off.map((v, i) => lerp(v, off[i], k));
    this.camera.position.copy(this.eye); this.camera.lookAt(this.aim); this.camera.setViewOffset(w, h, this.off[0], this.off[1], w, h);
  }
  render() { if (this.mini) return; this.renderer.render(this.scene, this.camera); }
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
  offline(); try { const game = (window.game = new Game()); if (location.hash !== '#manual') game.loop(); document.body.classList.add('ready'); }
  catch (e) { console.error(e); document.getElementById('loading').textContent = t('no3d'); }
}, 30)));

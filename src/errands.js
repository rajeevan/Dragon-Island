// More places: the jungle, the harbour market and the crystal island, and the hopping stones of Dragon Island.
import * as THREE from 'three';
import { star } from './clothes.js';
import { Kit, glow, paint, paintTwoSided } from './kit.js';
import { ACROSS, BESIDE, BOW, PIECES, Stop, WATER, eyes } from './stop.js';
import { lerp, makeRng, smooth } from './util.js';

const INK = '#3a2115', GOLD = '#ffd15a', GOLD_LOW = '#e0922a', WOOD = '#c98f52', WOOD_LOW = '#7d5230', PI = Math.PI;
const COLORS = [['#f2385a', '#a5173a'], ['#22a7c4', '#11607a'], ['#ffc62e', '#e0851a'], ['#7bbf35', '#3f7f1f'], ['#9a5fd0', '#5f3596'], ['#ff8a3a', '#c9541a'], ['#ff8fb8', '#d95a8c'], ['#4f7fe0', '#2a4a9a']];
const arc = (m, from, to, u, high) => m.position.set(lerp(from[0], to[0], u), lerp(from[1], to[1], u) + Math.sin(u * PI) * high, lerp(from[2], to[2], u));
const bump = (u, a = 0.8) => Math.sin(smooth(a, 1, u) * PI);
const smile = (k, y, z, r = 0.16) => k.add(new THREE.TorusGeometry(r, 0.035, 5, 10, PI), INK, { p: [0, y, z], r: [0, 0, PI], low: INK });
const see = new THREE.MeshLambertMaterial({ vertexColors: true, transparent: true, opacity: 0.45, depthWrite: false });

/** Eight things that travel from one place to another, one for every piece. */
export class Carry extends Stop {
  speed = 0.9; high = 2.5; turns = 1;
  /** `things` gives [draw, from, to] for each. They wait in sight unless `hidden`. */
  carry(things, { hidden = false, material = paint } = {}) { this.hidden = hidden; this.things = things.map(([fn, from, to]) => { const m = this.add(this.make(fn, material), ...from); m.userData = { from, to }; return m; }); }
  pose(t) {
    this.things.forEach((m, i) => { const u = this.pieces[i].on, { from, to } = m.userData; m.visible = !this.hidden || u > 0; arc(m, from, to, smooth(0, 1, u), this.high); m.rotation.y = smooth(0, 1, u) * 6.283 * this.turns; m.scale.setScalar(1 + bump(u) * 0.2); });
    this.after?.(t);
  }
}
const steps = (n) => [...Array(n).keys()];

// ---- Dragon Island

/** Flat stones rise from the river, and everyone hops across. */
export class Stones extends Stop {
  hop = true; speed = 0.9;
  constructor(i) {
    super(i); const [z0, len] = WATER, geo = steps(3).map((n) => new Kit().cyl(1.35, 1.5, 0.7, ['#d9a560', '#c98f52', '#e0b47a'][n], { p: [0, -0.62, 0], seg: 9, low: '#87502d' }).cyl(1.16, 1.3, 0.08, '#8fc653', { p: [0, 0.06, 0], seg: 9, low: '#5fa53a' }).ball(0.14, '#ff7d9b', { p: [0.8, 0.16, 0.4], s: [1, 0.6, 1], seg: 6, rows: 4 }).geometry());
    this.stones = this.pieces.map((_, n) => { const m = this.add(new THREE.Mesh(geo[n % 3], paint), (n % 2 ? 1 : -1) * 0.85, 0, z0 - (n + 0.5) * (len / PIECES)); m.castShadow = m.receiveShadow = true; m.rotation.y = n * 1.7; return m; });
  }
  pose(t) { this.stones.forEach((m, i) => { const u = this.pieces[i].on; m.visible = u > 0; m.position.y = -2.6 * (1 - smooth(0, 0.75, u)) + bump(u, 0.55) * 0.5; m.rotation.z = Math.sin(t * 1.3 + i) * 0.02; }); }
}

// ---- Jungle Island

const monkey = (k) => { const F = '#a5643a', L = '#6d3c20', S = '#f3cfa0'; k.ball(0.42, F, { p: [0, 0.5, 0], s: [0.9, 1.05, 0.85], low: L }).ball(0.3, S, { p: [0, 0.46, 0.16], s: [0.85, 1, 0.8] }).ball(0.42, F, { p: [0, 1.22, 0], low: L, seg: 14, rows: 10 }).ball(0.32, S, { p: [0, 1.16, 0.17], s: [1, 0.9, 0.8], seg: 12, rows: 8 }); for (const s of [-1, 1]) k.ball(0.17, S, { p: [s * 0.42, 1.26, 0], s: [0.5, 1, 1] }).ball(0.055, INK, { p: [s * 0.12, 1.26, 0.42], low: INK, seg: 7, rows: 5 }).cyl(0.07, 0.09, 0.75, F, { p: [s * 0.3, 0.72, 0], r: [0, 0, -s * 0.35], low: L, seg: 6 }).ball(0.15, F, { p: [s * 0.24, 0.1, 0.12], s: [0.9, 0.6, 1.4], low: L }); smile(k, 1.1, 0.43, 0.09); k.add(new THREE.TorusGeometry(0.28, 0.05, 5, 12, 4.4), F, { p: [0, 0.4, -0.5], r: [0, PI / 2, 0], low: L }); };
/** Monkeys swing over the path on a vine. */
export class Vines extends Stop {
  speed = 1.4;
  constructor(i) {
    super(i); this.z = -9;
    this.add(this.make((k) => { for (const s of [-1, 1]) { k.cyl(0.6, 1, 9, '#8a5a33', { p: [s * 7.2, -0.3, 0], seg: 9, low: '#5f3d22' }); for (const [x, y, r] of [[0, 9.6, 2.2], [1.4 * s, 8.6, 1.6], [-1.2 * s, 9, 1.5]]) k.ball(r, '#58a83a', { p: [s * 7.2 + x, y, -0.4], low: '#2a6b34', seg: 14, rows: 9 }); } k.cyl(0.32, 0.32, 15, '#8a5a33', { centered: true, p: [0, 8.4, 0], r: [0, 0, PI / 2], seg: 8, low: '#5f3d22' }); for (const [x, h] of [[-4.6, 3], [-3.1, 2.1], [3.3, 2.4], [4.8, 3.2]]) k.cyl(0.07, 0.07, h, '#4f9a35', { p: [x, 8.3 - h, 0.25], seg: 5 }).ball(0.3, '#7dbf3c', { p: [x, 8.3 - h, 0.25], s: [1, 0.5, 1] }); }), 0, 0, this.z);
    this.vine = this.add(this.make((k) => { k.cyl(0.08, 0.08, 6.4, '#4f9a35', { p: [0, -6.4, 0], seg: 6 }); for (let n = 0; n < 4; n++) k.ball(0.26, '#7dbf3c', { p: [(n % 2 ? 1 : -1) * 0.2, -1 - n * 1.35, 0], s: [1.2, 0.4, 0.8], low: '#3f8a35' }); }), 0, 8.2, this.z);
    const k = new Kit(); monkey(k); const geo = k.geometry(); this.sit = (n, s) => [s * (4.1 + (n % 4) * 0.95), 0.1, this.z + 1.7 + Math.floor(n / 4) * 1.5]; this.monkeys = this.pieces.map((_, n) => { const m = this.add(new THREE.Mesh(geo, paint)); m.castShadow = true; return m; });
  }
  pose(t) {
    const now = this.pieces.findIndex((p) => p.on > 0 && p.on < 1), swing = now < 0 ? Math.sin(t * 1.4) * 0.12 : lerp(-0.72, 0.72, smooth(0.15, 0.8, this.pieces[now].on)); this.vine.rotation.z = swing;
    this.monkeys.forEach((m, i) => {
      const u = this.pieces[i].on, a = this.sit(i, -1), b = this.sit(i, 1), hold = [Math.sin(swing) * 6, 8.2 - Math.cos(swing) * 6 - 1.2, this.z + 0.35]; m.rotation.z = 0;
      if (u <= 0 || u >= 1) { const p = u ? b : a; m.position.set(p[0], p[1] + Math.abs(Math.sin(t * 3 + i)) * (u ? 0.3 : 0.06), p[2]); } else if (u < 0.15) arc(m, a, hold, u / 0.15, 0.6); else if (u > 0.8) arc(m, hold, b, (u - 0.8) / 0.2, 0.5); else { m.position.set(...hold); m.rotation.z = swing; }
    });
  }
}
/** A garden along the path. Every piece is a bed of flowers. */
export class Garden extends Stop {
  speed = 1.1;
  constructor(i) {
    super(i); this.beds = BESIDE.map(([x, , z], n) => {
      this.add(this.make((k) => { k.round(2.7, 0.4, 2, 0.12, '#8a5a3a', { p: [0, 0.05, 0], low: '#5a3622' }); for (const s of [-1, 1]) k.round(2.9, 0.42, 0.2, 0.06, WOOD, { p: [0, 0.1, s * 1.02], low: WOOD_LOW }); }), x, 0, z); const [c, l] = COLORS[n];
      const g = this.add(new THREE.Group(), x, 0.2, z), geo = new Kit(); geo.cyl(0.06, 0.08, 1.3, '#4f9a35', { seg: 6 }).ball(0.2, '#7dbf3c', { p: [0.2, 0.5, 0], s: [1.3, 0.35, 0.7] }); for (let q = 0; q < 7; q++) { const a = q * 0.8976; geo.ball(0.2, c, { p: [Math.cos(a) * 0.3, 1.45 + Math.sin(a) * 0.3, 0.05], s: [1, 1, 0.5], low: l, seg: 8, rows: 6 }); } geo.ball(0.2, '#ffd54a', { p: [0, 1.45, 0.14], s: [1, 1, 0.6], seg: 10, rows: 7 }); const f = geo.geometry();
      return steps(6).map((q) => { const m = new THREE.Mesh(f, paint); m.castShadow = true; m.position.set((q % 3 - 1) * 0.85, 0, q > 2 ? -0.5 : 0.5); g.add(m); return m; });
    });
  }
  pose(t) { this.beds.forEach((b, i) => b.forEach((m, q) => { const u = smooth(q * 0.1, 0.45 + q * 0.1, this.pieces[i].on); m.visible = u > 0; m.scale.setScalar(Math.max(0.001, u + Math.sin(u * PI) * 0.3)); m.rotation.z = Math.sin(t * 1.5 + i + q) * 0.07; })); }
}
const duck = (r, c, low) => (k) => { k.ball(0.55 * r, c, { p: [0, 0.5 * r, 0], s: [0.9, 0.8, 1.2], low, seg: 14, rows: 10 }).ball(0.38 * r, c, { p: [0, 1.15 * r, 0.42 * r], low, seg: 14, rows: 10 }).add(new THREE.ConeGeometry(0.17 * r, 0.36 * r, 8), '#ff8a2a', { p: [0, 1.08 * r, 0.88 * r], r: [PI / 2, 0, 0], s: [1.3, 1, 0.7] }).add(new THREE.ConeGeometry(0.2 * r, 0.4 * r, 6), c, { p: [0, 0.72 * r, -0.68 * r], r: [-1, 0, 0], low }); for (const s of [-1, 1]) k.ball(0.3 * r, c, { p: [s * 0.46 * r, 0.55 * r, -0.05 * r], s: [0.35, 0.7, 1.2], low }).ball(0.065 * r, INK, { p: [s * 0.17 * r, 1.25 * r, 0.74 * r], low: INK, seg: 7, rows: 5 }); };
/** Ducklings are lost in the bushes. They come back to their mother one by one. */
export class Lost extends Stop {
  speed = 1.6;
  constructor(i) {
    super(i); this.add(this.make((k) => { for (const s of [-1, 1]) for (const [x, z, r] of [[7, -5, 1.5], [8.2, -8, 1.8], [7.4, -11, 1.6], [6.6, -13.5, 1.4]]) k.ball(r, '#58a83a', { p: [s * x, 0.7, z], low: '#2a6b34', seg: 12, rows: 8 }).ball(r * 0.6, '#7dbf3c', { p: [s * (x - 0.9), 0.5, z + 0.7], low: '#3f8a35' }); }));
    this.mother = this.add(this.make(duck(1.75, '#ffffff', '#cfdcea')), 0.4, 0.1, -6.2); this.mother.rotation.y = 0.5;
    const k = new Kit(); duck(0.95, '#ffd23a', '#e89a1a')(k); const geo = k.geometry(); this.from = this.pieces.map((_, n) => [(n % 2 ? 1 : -1) * 7.6, 0.1, -5.2 - Math.floor(n / 2) * 2.7]); this.to = this.pieces.map((_, n) => [-2.6 + (n % 4) * 1.75, 0.1, -8.6 - Math.floor(n / 4) * 1.7]);
    this.ducks = this.from.map(() => { const m = this.add(new THREE.Mesh(geo, paint)); m.castShadow = true; return m; });
  }
  pose(t) { const aside = smooth(0, 1, this.open) * 6.5; this.mother.position.x = 0.4 + aside * 0.8; this.mother.position.y = 0.1 + Math.abs(Math.sin(t * 2)) * 0.08 + Math.abs(Math.sin(this.open * 12)) * 0.5 * Math.sin(this.open * PI); this.ducks.forEach((m, i) => { const u = this.pieces[i].on, a = this.from[i], b = this.to[i], go = u > 0 && u < 1; m.visible = u > 0; arc(m, a, b, u, 0); m.position.x += aside; m.position.y += Math.abs(Math.sin(t * (go ? 14 : 3) + i)) * (go ? 0.25 : 0.06); m.rotation.y = go ? Math.atan2(b[0] - a[0], b[2] - a[2]) : lerp(0, Math.sin(t + i) * 0.4, u); }); }
}
/** Eight logs become a raft that covers the river. */
export class Raft extends Stop {
  speed = 0.9;
  constructor(i) {
    super(i); const [z0, len] = WATER, log = new Kit().cyl(0.4, 0.4, len, '#b9773f', { centered: true, r: [PI / 2, 0, 0], seg: 10, low: '#7d4a28' }); for (const s of [-1, 1]) log.cyl(0.33, 0.33, 0.06, '#f0cf9a', { centered: true, p: [0, 0, s * (len / 2 + 0.01)], r: [PI / 2, 0, 0], seg: 10 }); for (const z of [-0.3, 0.3]) log.add(new THREE.TorusGeometry(0.42, 0.07, 5, 12), '#fff0cf', { p: [0, 0, z * len] }); const geo = log.geometry();
    this.logs = this.pieces.map((_, n) => { const m = this.add(new THREE.Mesh(geo, paint), (n - 3.5) * 0.8, 0, z0 - len / 2); m.castShadow = m.receiveShadow = true; return m; });
  }
  pose(t) { this.logs.forEach((m, i) => { const u = this.pieces[i].on, d = 1 - smooth(0, 0.85, u), s = i < 4 ? -1 : 1; m.visible = u > 0; m.position.set((i - 3.5) * 0.8 + s * d * 16, -0.22 + Math.sin(t * 1.5 + i * 0.5) * 0.05 - bump(u, 0.75) * 0.25, m.position.z); m.rotation.z = s * d * 9; }); }
}
/** Rungs for a ladder against a cliff. A parrot at the top flies up when it is finished. */
export class Ladder extends Stop {
  speed = 0.8; aim = 3.2;
  constructor(i) {
    super(i); const x = 5.6, z = -11.5, H = 7.6; this.top = [x, H + 0.7, z];
    this.add(this.make((k) => { k.add(new THREE.CylinderGeometry(2.5, 3.3, H, 9, 3), '#c9804a', { p: [0, H / 2 - 0.2, -1.6], flat: true, low: '#8a4f30' }).add(new THREE.CylinderGeometry(2.7, 2.5, 0.6, 9), '#7dbf3c', { p: [0, H - 0.1, -1.6], low: '#4f9a35' }); for (const [a, b, r] of [[-1.5, -2, 0.7], [1.6, -1.2, 0.6]]) k.ball(r, '#58a83a', { p: [a, H + 0.4, b], low: '#2a6b34' }); k.cyl(0.6, 0.45, 0.3, '#a87445', { p: [0, H + 0.2, -0.9], seg: 12 }); for (const s of [-1, 1]) k.cyl(0.13, 0.15, H + 0.9, WOOD, { p: [s * 0.95, 0, 1.75], r: [-0.12, 0, 0], low: WOOD_LOW, seg: 8 }); }), x, 0, z);
    const geo = new Kit().cyl(0.15, 0.15, 2.3, '#ffc26a', { centered: true, r: [0, 0, PI / 2], seg: 8, low: '#d98a3a' }).ball(0.19, '#f0602a', { p: [-1.15, 0, 0] }).ball(0.19, '#f0602a', { p: [1.15, 0, 0] }).geometry();
    this.rungs = this.pieces.map((_, n) => { const y = 0.75 + n * 0.93, m = this.add(new THREE.Mesh(geo, paint)); m.castShadow = true; m.userData.to = [x, y, z + 1.75 - y * 0.12]; return m; });
    this.bird = this.add(new THREE.Group()); this.bird.add(this.make((k) => { k.ball(0.45, '#f0383a', { s: [0.85, 1.15, 0.9], low: '#b81f2a', seg: 14, rows: 10 }).ball(0.33, '#f0383a', { p: [0, 0.62, 0.08], seg: 12, rows: 9 }).add(new THREE.ConeGeometry(0.14, 0.32, 7), '#ffd54a', { p: [0, 0.56, 0.45], r: [2, 0, 0] }).round(0.3, 0.9, 0.12, 0.05, '#2f7fe0', { p: [0, -0.6, -0.35], r: [0.5, 0, 0] }); eyes(k, 0.7, 0.3, 0.06, 0.14); }));
    this.wings = [-1, 1].map((s) => { const g = new THREE.Group(); g.position.set(s * 0.32, 0.15, 0); g.add(this.make((k) => k.round(0.85, 0.12, 0.5, 0.05, '#ffc62e', { p: [s * 0.4, 0, 0] }).round(0.5, 0.11, 0.42, 0.05, '#2f7fe0', { p: [s * 0.95, 0, -0.04] }))); this.bird.add(g); return g; });
  }
  pose(t) {
    this.rungs.forEach((m, i) => { const u = this.pieces[i].on, to = m.userData.to; m.visible = u > 0; arc(m, [1, 0.6, -4], to, smooth(0, 0.9, u), 2); m.rotation.z = (1 - smooth(0, 0.9, u)) * 6; m.scale.setScalar(1 + bump(u) * 0.2); });
    const o = this.open, a = t * 0.8; this.bird.position.set(lerp(this.top[0], Math.sin(a) * 6, o), this.top[1] + 0.2 + o * 2 + Math.sin(t * 2) * 0.1, lerp(this.top[2] - 0.9, -7 + Math.cos(a) * 5, o)); this.bird.rotation.y = lerp(-0.5, a + PI / 2, o); this.wings.forEach((w, n) => { w.rotation.z = (n ? 1 : -1) * (o > 0 ? Math.sin(t * 14) * 0.7 : -1.2); });
  }
}
/** Steps wind up around a tree, to the house in it. */
export class Treehouse extends Stop {
  speed = 0.85; aim = 3.4;
  constructor(i) {
    super(i); const x = 6, z = -11.5; this.at = [x, z];
    this.add(this.make((k) => { k.cyl(1, 1.6, 10, '#8a5a33', { p: [0, -0.3, 0], seg: 11, low: '#5f3d22' }); for (const [a, b, c, r] of [[0, 11.4, -0.5, 2.9], [2.3, 10.4, -0.4, 2], [-2.3, 10.5, -0.5, 2]]) k.ball(r, '#58a83a', { p: [a, b, c], low: '#2a6b34', seg: 16, rows: 10 }); k.cyl(2.7, 2.5, 0.35, WOOD, { p: [0, 5.3, 0], seg: 14, low: WOOD_LOW }).box(3, 2.2, 2.8, '#ffd9a0', { p: [0, 5.6, 0], low: '#e0a860' }).add(new THREE.ConeGeometry(2.7, 1.7, 4), '#f0602a', { p: [0, 8.6, 0], r: [0, PI / 4, 0], low: '#bb3413' }).round(0.9, 1.5, 0.16, 0.06, '#a8603f', { p: [-0.6, 6.4, 1.42] }).round(0.75, 0.75, 0.16, 0.06, '#63c4e8', { p: [0.75, 6.8, 1.42] }); }), x, 0, z);
    this.lamp = this.add(new THREE.Mesh(new Kit().round(0.78, 0.78, 0.1, 0.05, '#ffe98a', { low: '#ffc84a' }).geometry(), glow), x + 0.75, 6.8, z + 1.5);
    const geo = new Kit().round(1.9, 0.26, 0.85, 0.08, '#ffc26a', { p: [0.95, 0, 0], low: '#d98a3a' }).cyl(0.08, 0.1, 1.1, '#fff0cf', { p: [1.75, 0.1, 0], seg: 6 }).ball(0.15, '#f0602a', { p: [1.75, 1.25, 0] }).geometry();
    this.steps = this.pieces.map((_, n) => { const m = this.add(new THREE.Mesh(geo, paint)); m.castShadow = true; const a = 2.7 - n * 0.52; m.userData = { a, to: [x + Math.cos(a) * 1.1, 0.5 + n * 0.62, z + Math.sin(a) * 1.1] }; return m; });
  }
  pose() { this.steps.forEach((m, i) => { const u = this.pieces[i].on, e = smooth(0, 0.85, u); m.visible = u > 0; arc(m, [1, 0.4, -4], m.userData.to, e, 3); m.rotation.y = -m.userData.a + (1 - e) * 5; m.scale.setScalar(1 + bump(u) * 0.15); }); this.lamp.visible = this.open > 0.2; }
}

// ---- Market Island

const crabby = (k) => { k.ball(0.75, '#f0483a', { p: [0, 0.7, 0], s: [1.15, 0.9, 0.9], low: '#a8231f', seg: 16, rows: 10 }).cyl(0.62, 0.62, 0.35, '#ffffff', { p: [0, 1.25, 0], seg: 14 }).ball(0.62, '#ffffff', { p: [0, 1.7, 0], s: [1, 0.6, 1] }); eyes(k, 0.95, 0.62, 0.1, 0.25); smile(k, 0.62, 0.68, 0.15); };
/** A market stall. Eight things go into the basket. */
export class Shop extends Carry {
  high = 1.8; aim = 3;
  constructor(i) {
    super(i); const x = 6.2, z = -10;
    this.add(this.make((k) => { k.round(5.4, 1.5, 1.7, 0.12, WOOD, { p: [0, 0.75, 0], low: WOOD_LOW }).round(5.7, 0.2, 2, 0.08, '#fff0cf', { p: [0, 1.6, 0] }); for (const a of [-2.6, 2.6]) for (const b of [-1.5, 0.9]) k.cyl(0.11, 0.11, 4.6, '#fff0cf', { p: [a, 0, b], seg: 7 }); for (let n = 0; n < 8; n++) k.box(0.74, 0.14, 3.3, n % 2 ? '#ffffff' : '#f2385a', { p: [(n - 3.5) * 0.74, 4.5, -0.2], r: [0.22, 0, 0], low: n % 2 ? '#e3d9d0' : '#c9203f' }).ball(0.37, n % 2 ? '#ffffff' : '#f2385a', { p: [(n - 3.5) * 0.74, 4.15, 1.42], s: [1, 0.8, 0.3], low: n % 2 ? '#e3d9d0' : '#c9203f' }); }), x, 0, z);
    this.keeper = this.add(this.make(crabby), x, 1.1, z - 1.5);
    this.add(this.make((k) => { k.cyl(1.35, 1.05, 0.9, '#d9a05a', { seg: 14, low: '#9a6236' }).cyl(1.2, 1.2, 0.05, '#7d5230', { p: [0, 0.88, 0], seg: 14, low: '#7d5230' }).add(new THREE.TorusGeometry(1.3, 0.12, 7, 20).rotateX(PI / 2), '#f0c98a', { p: [0, 0.9, 0] }).add(new THREE.TorusGeometry(1.2, 0.1, 6, 18, PI), '#d9a05a', { p: [0, 0.95, 0] }); }), 2.7, 0, -5.4);
    const fruit = [(k) => k.ball(0.42, '#f2385a', { low: '#a5173a' }).cyl(0.04, 0.04, 0.3, WOOD_LOW, { p: [0, 0.35, 0], seg: 5 }), (k) => k.ball(0.42, '#ff9a2e', { low: '#d96a14' }).ball(0.12, '#63b52f', { p: [0, 0.4, 0] }), (k) => k.ball(0.36, '#ffd23a', { s: [1.4, 0.85, 0.85], low: '#e0a01a' }), (k) => k.ball(0.34, '#8fc653', { p: [0, -0.05, 0], low: '#4f8a2a' }).ball(0.24, '#8fc653', { p: [0, 0.3, 0], low: '#6fa83a' })];
    this.carry(this.pieces.map((_, n) => [fruit[n % 4], [x + (n - 3.5) * 0.62, 2.05, z + (n % 2 ? 0.45 : -0.25)], [2.7 + Math.cos(n * 0.9) * (n < 6 ? 0.7 : 0.2), n < 6 ? 1.05 : 1.55, -5.4 + Math.sin(n * 0.9) * (n < 6 ? 0.7 : 0.2)]]));
  }
  after(t) { this.keeper.position.y = 1.1 + Math.abs(Math.sin(t * (this.open > 0 && this.open < 1 ? 9 : 2))) * 0.18; this.keeper.rotation.y = -0.35 + Math.sin(t * 0.8) * 0.2; }
}
/** A big balance. Eight weights make both sides equal. */
export class Scale extends Carry {
  high = 3; aim = 3.2;
  constructor(i) {
    super(i); const z = -11; this.z = z; this.x = 7.4;
    this.add(this.make((k) => { k.cyl(1.2, 1.7, 0.6, '#5b8fb0', { seg: 14, low: '#3a6080' }).cyl(0.25, 0.4, 5.6, GOLD, { p: [0, 0.5, 0], seg: 12, low: GOLD_LOW }).ball(0.5, GOLD, { p: [0, 6.1, 0], low: GOLD_LOW, seg: 14, rows: 10 }); }), this.x, 0, z);
    this.beam = this.add(this.make((k) => k.round(8.6, 0.38, 0.38, 0.12, GOLD, { low: GOLD_LOW })), this.x, 5.6, z);
    this.pans = [-1, 1].map((s) => this.add(this.make((k) => { for (const a of [0, 2.09, 4.19]) k.cyl(0.04, 0.04, 2.95, '#fff0cf', { p: [Math.cos(a) * 1.5, -2.8, Math.sin(a) * 1.5], r: [Math.sin(a) * -0.5, 0, Math.cos(a) * 0.5], seg: 4 }); k.cyl(1.7, 1.2, 0.35, '#5b8fb0', { p: [0, -3.1, 0], seg: 18, low: '#3a6080' }); if (s < 0) { k.ball(1.05, '#8a94b0', { p: [0, -2, 0], low: '#565f80', s: [1.1, 1, 1], seg: 12, rows: 8 }); eyes(k, -1.75, 0.92, 0.12, 0.28); smile(k, -2.05, 1.03, 0.16); } })));
    this.carry(this.pieces.map((_, n) => [(k) => k.cyl(0.34, 0.42, 0.62, COLORS[n][0], { low: COLORS[n][1], seg: 12 }).ball(0.17, GOLD, { p: [0, 0.7, 0] }), [3.2 + (n % 4) * 0.95, 0.05, -4 - Math.floor(n / 4) * 1.1], [0, 0, 0]]));
  }
  after(t) {
    const full = this.pieces.reduce((n, p) => n + smooth(0.7, 1, p.on), 0) / PIECES, a = 0.3 * (1 - full) + Math.sin(t * 1.2) * 0.015; this.beam.rotation.z = a;
    this.pans.forEach((m, n) => { const s = n ? 1 : -1; m.position.set(this.x + s * 4.1 * Math.cos(a), 5.6 + s * 4.1 * Math.sin(a), this.z); }); const pan = this.pans[1].position;
    this.things.forEach((m, i) => { m.userData.to = [pan.x + (i % 4 - 1.5) * 0.62, pan.y - 2.74 + (i > 3 ? 0.62 : 0), pan.z + (i % 2 ? 0.35 : -0.35)]; if (this.pieces[i].on >= 1) m.position.set(...m.userData.to); });
  }
}
/** A chest with eight locks. */
export class Chest extends Stop {
  speed = 0.9; aim = 3;
  constructor(i) {
    super(i); const z = 0, whole = new THREE.Group(); this.group.add(whole); whole.position.set(6.2, 0, -9); whole.rotation.y = -0.35; this.add = (m, x = 0, y = 0, zz = 0) => { m.position.set(x, y, zz); whole.add(m); return m; };
    this.add(this.make((k) => { k.round(6.2, 3, 3.6, 0.15, '#b5713f', { p: [0, 1.5, 0], low: '#7d4a28' }); for (const x of [-2.6, 0, 2.6]) k.round(0.45, 3.1, 3.75, 0.08, GOLD, { p: [x, 1.52, 0], low: GOLD_LOW }); k.round(6.4, 0.35, 3.8, 0.08, GOLD, { p: [0, 2.85, 0], low: GOLD_LOW }); }), 0, 0, z);
    this.lid = this.add(new THREE.Group(), 0, 3, z - 1.8); this.lid.add(this.make((k) => { k.add(new THREE.CylinderGeometry(1.8, 1.8, 6.2, 20, 1, false, 0, PI).rotateZ(PI / 2), '#c98048', { p: [0, 0, 1.8], low: '#8a5230' }); for (const x of [-2.6, 0, 2.6]) k.add(new THREE.CylinderGeometry(1.88, 1.88, 0.45, 20, 1, false, 0, PI).rotateZ(PI / 2), GOLD, { p: [x, 0, 1.8], low: GOLD_LOW }); }, paintTwoSided));
    this.gold = this.add(new THREE.Group(), 0, 2.4, z); const coin = new Kit().cyl(0.34, 0.34, 0.1, GOLD, { seg: 14, low: GOLD_LOW }).geometry(), rng = makeRng(4); this.coins = steps(26).map((n) => { const m = new THREE.Mesh(coin, paint); m.userData = { x: (rng() - 0.5) * 5, z: (rng() - 0.5) * 2.4, r: rng() * 3, h: rng() }; this.gold.add(m); return m; });
    const dial = (c, l) => new Kit().cyl(0.56, 0.6, 0.3, '#fff0cf', { centered: true, r: [PI / 2, 0, 0], seg: 18, low: '#d9b884' }).cyl(0.4, 0.4, 0.4, c, { centered: true, r: [PI / 2, 0, 0], seg: 16, low: l }).box(0.14, 0.62, 0.1, '#ffffff', { centered: true, p: [0, 0, 0.21] }).geometry(), off = dial('#8a7a70', '#5a4c44'), on = dial('#63c43a', '#3a8a24');
    this.dials = this.pieces.map((_, n) => { const m = this.add(new THREE.Mesh(off, paint), (n % 4 - 1.5) * 1.32, n < 4 ? 2.05 : 0.85, z + 1.95); m.userData = { off, on }; return m; });
  }
  pose(t) {
    this.dials.forEach((m, i) => { const u = this.pieces[i].on; m.geometry = u > 0.6 ? m.userData.on : m.userData.off; m.rotation.z = -smooth(0, 0.8, u) * PI * 2.5; m.scale.setScalar(1 + bump(u, 0.5) * 0.35); });
    const o = smooth(0, 0.6, this.open); this.lid.rotation.x = -o * 1.75; this.gold.visible = o > 0; this.coins.forEach((m) => { const { x, z, r, h } = m.userData; m.position.set(x, o * (0.45 + h * 0.5) + Math.sin(smooth(0.2, 1, this.open) * PI) * (1.5 + h * 4), z); m.rotation.set(r + this.open * 8 * h, r, Math.sin(t + r) * 0.2); });
  }
}
/** A line over the water. Eight small sailors slide to the other side, and the dragon glides after them. */
export class Zip extends Stop {
  air = true; speed = 1.5; aim = 1.5;
  constructor(i) {
    super(i); const [z0, len] = WATER, x = 3.9, a = [x, 6.4, z0 + 2.2], b = [x, 3.6, z0 - len - 2.2]; this.ends = [a, b];
    this.add(this.make((k) => { for (const [px, h, pz] of [a, b]) { k.cyl(0.24, 0.34, h + 0.5, WOOD, { p: [px, 0, pz], seg: 9, low: WOOD_LOW }).ball(0.4, '#f0602a', { p: [px, h + 0.6, pz] }).cyl(1.25, 1.25, 0.25, '#ffc26a', { p: [px, h - 2.4, pz], seg: 12, low: '#d98a3a' }); } const l = Math.hypot(a[1] - b[1], a[2] - b[2]); k.cyl(0.07, 0.07, l, '#fff0cf', { centered: true, p: [x, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], r: [PI / 2 + Math.atan2(a[1] - b[1], a[2] - b[2]), 0, 0], seg: 6 }); for (let n = 0; n < 12; n++) { const v = (n + 0.5) / 12; k.add(new THREE.ConeGeometry(0.28, 0.6, 3), COLORS[n % 8][0], { p: [x, lerp(a[1], b[1], v) - 0.35, lerp(a[2], b[2], v)], r: [PI, 0, 0], s: [0.3, 1, 1] }); } }));
    this.kits = this.pieces.map((_, n) => { const k = new Kit(), [c, l] = COLORS[n]; k.ball(0.46, c, { p: [0, 0.45, 0], s: [0.95, 1, 0.9], low: l, seg: 14, rows: 10 }).cyl(0.36, 0.36, 0.12, '#ffffff', { p: [0, 0.82, 0], seg: 12 }).ball(0.3, '#ffffff', { p: [0, 0.95, 0], s: [1, 0.55, 1] }); eyes(k, 0.58, 0.38, 0.07, 0.16); for (const s of [-1, 1]) k.cyl(0.06, 0.06, 0.75, c, { p: [s * 0.36, 0.55, 0], r: [0, 0, s * 0.35 * -1], low: l, seg: 5 }); const m = this.add(new THREE.Mesh(k.geometry(), paint)); m.castShadow = true; return m; });
    this.wait = (n) => [(n % 4 - 1.5) * 1.5 - 2.6, 0.05, z0 + 2.2 + Math.floor(n / 4) * 1.4 - 1]; this.land = (n) => [(n % 4 - 1.5) * 1.5 - 2.5, 0.05, z0 - len - 2.5 - Math.floor(n / 4) * 1.5];
  }
  pose(t) {
    const [a, b] = this.ends; this.kits.forEach((m, i) => {
      const u = this.pieces[i].on, from = this.wait(i), to = this.land(i), on = (v) => [lerp(a[0], b[0], v), lerp(a[1], b[1], v) - 1.4, lerp(a[2], b[2], v)];
      if (u <= 0) m.position.set(from[0], from[1] + Math.abs(Math.sin(t * 2.5 + i)) * 0.12, from[2]); else if (u < 0.25) arc(m, from, on(0), u / 0.25, 1); else if (u < 0.8) m.position.set(...on(((u - 0.25) / 0.55) ** 1.4)); else arc(m, on(1), to, (u - 0.8) / 0.2, 0.6);
      if (u >= 1) m.position.y += Math.abs(Math.sin(t * 4 + i)) * 0.25; m.rotation.x = u > 0.25 && u < 0.8 ? 0.35 : 0;
    });
  }
}
/** Big bubbles with a fish inside. Pop them, and the fish jump back into the water beside the path. */
export class Bubbles extends Stop {
  speed = 1.1;
  constructor(i) {
    super(i); this.balls = new THREE.SphereGeometry(1.15, 20, 14); const skin = new Kit().add(this.balls, '#c9f2ff', { low: '#ff9ad0' }).ball(0.2, '#ffffff', { p: [-0.45, 0.55, 0.8], s: [1.5, 1, 0.5], low: '#ffffff' }).geometry();
    this.add(this.make((k) => { for (const s of [-1, 1]) k.cyl(2.3, 2.3, 0.12, '#3fb6dc', { p: [s * 8.4, 0, -9], s: [1, 1, 1.9], seg: 24, low: '#2a8fb8' }).add(new THREE.TorusGeometry(2.35, 0.25, 6, 28).rotateX(PI / 2), '#f3dfae', { p: [s * 8.4, 0.05, -9], s: [1, 1, 1.9] }); }));
    this.fish = ACROSS.map(([x, , z], n) => {
      const [c, l] = COLORS[n], f = this.add(this.make((k) => { k.ball(0.5, c, { s: [1.25, 0.9, 0.6], low: l, seg: 14, rows: 10 }).add(new THREE.ConeGeometry(0.4, 0.55, 4), c, { p: [-0.78, 0, 0], r: [0, 0, -PI / 2], s: [1, 1, 0.35], low: l }).add(new THREE.ConeGeometry(0.22, 0.4, 4), l, { p: [0, 0.5, 0], s: [1, 1, 0.3] }); for (const s of [-1, 1]) k.ball(0.13, '#ffffff', { p: [0.36, 0.13, s * 0.24], low: '#ffffff' }).ball(0.07, INK, { p: [0.4, 0.13, s * 0.34], low: INK }); }));
      const b = this.add(new THREE.Mesh(skin, see)); b.renderOrder = 3; return { f, b, x, z };
    });
  }
  pose(t) {
    this.fish.forEach(({ f, b, x, z }, i) => {
      const u = this.pieces[i].on, y = 1.7 + Math.sin(t * 1.4 + i * 1.3) * 0.25, v = smooth(0.2, 1, u), s = x < 0 ? -1 : 1; b.visible = u < 0.2; b.position.set(x, y, z); b.scale.setScalar(1 + u * 2.2 + Math.sin(t * 2.2 + i) * 0.03);
      f.visible = u < 1; arc(f, [x, y, z], [s * 8.4, -0.3, -9], v, 3.2); f.rotation.set(0, v > 0 ? (s < 0 ? PI : 0) : Math.sin(t + i) * 0.6, v > 0 ? lerp(0.9, -1.1, v) : 0); f.scale.setScalar(1 - smooth(0.92, 1, u));
    });
  }
}
/** A ship on a pond beside the path. Its sails go up, and it sails off. */
export class Sails extends Stop {
  speed = 0.9; aim = 3;
  constructor(i) {
    super(i); const x = 6.6, z = -12; this.at = [x, z];
    this.add(this.make((k) => k.cyl(5.6, 5.6, 0.1, '#3fb6dc', { s: [1.1, 1, 0.85], seg: 36, low: '#2a8fb8' }).add(new THREE.TorusGeometry(5.65, 0.35, 7, 40).rotateX(PI / 2), '#f3dfae', { s: [1.1, 1, 0.85] })), x, 0, z);
    this.ship = this.add(new THREE.Group(), x, 0.1, z); this.ship.add(this.make((k) => { k.add(new THREE.CylinderGeometry(1.6, 0.95, 1.7, 20, 1), '#b5713f', { p: [0, 0.7, 0], s: [2, 1, 0.9], low: '#7d4a28' }).cyl(1.66, 1.66, 0.22, GOLD, { p: [0, 1.5, 0], s: [2, 1, 0.9], seg: 20, low: GOLD_LOW }); for (const a of [-1.5, 1.3]) k.cyl(0.11, 0.15, a < 0 ? 5.2 : 6.2, '#fff0cf', { p: [a, 1.4, 0], seg: 8, low: WOOD }); }));
    const sail = (w, h, c, l) => (k) => k.ball(1, c, { s: [w, h, 0.28], low: l, seg: 14, rows: 8 }), flag = (c) => (k) => k.add(new THREE.ConeGeometry(0.4, 1.1, 3), c, { r: [0, 0, -PI / 2], s: [1, 1, 0.25], low: c });
    this.parts = [[sail(1.25, 0.95, '#ffffff', '#e3d5c0'), [1.3, 3.1, 0.4]], [sail(1.15, 0.9, '#f2385a', '#b81f40'), [-1.5, 3, 0.4]], [sail(1.05, 0.8, '#f2385a', '#b81f40'), [1.3, 4.8, 0.4]], [sail(0.95, 0.75, '#ffffff', '#e3d5c0'), [-1.5, 4.6, 0.4]], [sail(0.8, 0.6, '#ffffff', '#e3d5c0'), [1.3, 6.2, 0.35]], [sail(0.7, 0.5, '#f2385a', '#b81f40'), [-1.5, 5.85, 0.35]], [flag('#ffc62e'), [1.85, 7.5, 0]], [flag('#22a7c4'), [-0.95, 6.6, 0]]].map(([fn, to]) => { const m = this.make(fn); m.userData.to = to; this.ship.add(m); return m; });
  }
  pose(t) {
    this.parts.forEach((m, i) => { const u = this.pieces[i].on, e = smooth(0, 0.7, u), [x, y, z] = m.userData.to; m.visible = u > 0; m.position.set(x, lerp(1.6, y, e), z); m.scale.set(1, Math.max(0.05, e + bump(u, 0.5) * 0.15), 1 + Math.sin(t * 2 + i) * 0.12 + this.open * 0.8); });
    const [x, z] = this.at, o = this.open; this.ship.position.set(x + Math.sin(o * PI * 2) * 1.8, 0.1 + Math.sin(t * 1.4) * 0.08, z + Math.sin(o * PI) * 1.2); this.ship.rotation.set(0, 0.35 + Math.sin(o * PI * 2) * 0.35, Math.sin(t * 1.1) * 0.035);
  }
}

// ---- Crystal Island

const ICE = '#a8f0ea', ICE_LOW = '#4fa8c4';
/** Pieces of ice become a slide, and then someone tries it out. */
export class Slide extends Stop {
  speed = 0.85; aim = 4;
  constructor(i) {
    super(i); this.path = (v) => { const a = 2.3 - v * 3.9; return [5.6 + Math.cos(a) * 2.7, 6.2 * (1 - v) ** 1.25 + 0.35, -11 + Math.sin(a) * 2.7]; };
    this.add(this.make((k) => { k.cyl(0.9, 1.4, 5.9, '#b8a5e8', { seg: 7, low: '#6f5fb0' }).cyl(1.3, 0.9, 0.4, '#e3d9ff', { p: [0, 5.7, 0], seg: 7 }); for (let n = 0; n < 5; n++) k.add(new THREE.ConeGeometry(0.42, 1.8 + n % 3 * 0.6, 5), COLORS[n % 2 ? 4 : 1][0], { p: [Math.cos(n * 1.3) * 1.6, 0.6, Math.sin(n * 1.3) * 1.6], r: [Math.sin(n * 1.3) * 0.35, 0, -Math.cos(n * 1.3) * 0.35], flat: true }); }), 5.6, 0, -11);
    this.parts = this.pieces.map((_, n) => {
      const mid = this.path((n + 0.5) / PIECES), a = this.path(n / PIECES), b = this.path((n + 1) / PIECES), l = Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]), m = this.add(this.make((k) => { k.round(1.9, 0.26, l * 1.18, 0.08, ICE, { low: ICE_LOW }); for (const s of [-1, 1]) k.round(0.24, 0.62, l * 1.2, 0.1, '#ffffff', { p: [s * 0.95, 0.25, 0], low: '#bfe3f0' }); }), ...mid); m.rotation.order = 'YXZ'; m.rotation.y = Math.atan2(b[0] - a[0], b[2] - a[2]); m.rotation.x = Math.atan2(a[1] - b[1], Math.hypot(b[0] - a[0], b[2] - a[2])); m.userData.mid = mid; return m;
    });
    this.fox = this.add(this.make((k) => { k.ball(0.46, '#ffffff', { p: [0, 0.45, 0], s: [0.9, 0.85, 1.15], low: '#c3d9ec' }).ball(0.42, '#ffffff', { p: [0, 0.98, 0.35], low: '#d9e8f4', seg: 14, rows: 10 }).ball(0.09, INK, { p: [0, 0.93, 0.8], low: INK }).ball(0.32, '#ffffff', { p: [0, 0.55, -0.7], s: [0.8, 0.8, 1.6], r: [-0.5, 0, 0], low: '#bfd4e8' }); for (const s of [-1, 1]) k.add(new THREE.ConeGeometry(0.17, 0.4, 5), '#ffffff', { p: [s * 0.24, 1.42, 0.3], low: '#ffb0c4' }).ball(0.06, INK, { p: [s * 0.17, 1.06, 0.72], low: INK }); }));
  }
  pose(t) { this.parts.forEach((m, i) => { const u = this.pieces[i].on, d = (1 - u) ** 2; m.visible = u > 0; m.position.y = m.userData.mid[1] + d * 8 - bump(u) * 0.12; m.scale.setScalar(0.4 + 0.6 * smooth(0, 0.6, u)); }); const o = smooth(0.05, 1, this.open), [x, y, z] = this.path(o), [a, , b] = this.path(Math.min(1, o + 0.02)); this.fox.position.set(x, y + 0.1 + (this.open ? 0 : Math.abs(Math.sin(t * 2.5)) * 0.15), z); if (o < 0.97) this.fox.rotation.y = this.open > 0.02 ? Math.atan2(a - x, b - z) : 0; }
}
/** A friendly sphinx with a riddle collar. When all its gems shine, it lets everyone pass. */
export class Sphinx extends Stop {
  speed = 0.9; aim = 0.6;
  constructor(i) {
    super(i); const F = '#ffd08a', L = '#c9803a', B = '#3f7fd0'; this.beast = this.add(new THREE.Group(), 0, 0, -10.5);
    this.beast.add(this.make((k) => {
      k.round(3.6, 2.6, 5, 0.9, F, { p: [0, 1.4, -1.6], low: L }); for (const s of [-1, 1]) k.round(1.05, 0.9, 3.4, 0.35, F, { p: [s * 1.5, 0.45, 1.6], low: L }).ball(1.25, F, { p: [s * 1.6, 1.15, -3], low: L }).round(0.75, 2.6, 0.7, 0.25, B, { p: [s * 1.55, 3.7, 0.35], low: '#244f8f' });
      k.ball(1.75, B, { p: [0, 5, -0.2], s: [1.12, 1, 0.9], low: '#244f8f', seg: 20, rows: 14 }).ball(1.5, F, { p: [0, 4.75, 0.35], low: '#e0a05a', seg: 20, rows: 14 }).round(2.5, 0.36, 0.5, 0.12, GOLD, { p: [0, 5.75, 1.18], r: [-0.4, 0, 0] }).ball(0.2, '#e08a5a', { p: [0, 4.6, 1.85], s: [1.2, 0.8, 0.7] }); eyes(k, 5, 1.6, 0.2, 0.52); k.add(new THREE.TorusGeometry(0.4, 0.07, 6, 14, PI), INK, { p: [0, 4.35, 1.72], r: [0.15, 0, PI], low: INK }); k.round(3.2, 0.7, 0.4, 0.15, GOLD, { p: [0, 2.9, 1.05], low: GOLD_LOW });
    }));
    this.tail = this.make((k) => k.cyl(0.16, 0.2, 2.6, F, { low: L, seg: 7 }).ball(0.42, B, { p: [0, 2.8, 0] })); this.tail.position.set(1.7, 1.6, -3.8); this.beast.add(this.tail);
    const gem = (c, l) => new Kit().add(new THREE.OctahedronGeometry(0.46), c, { flat: true, low: l, s: [0.8, 1.1, 0.6] }).geometry(); this.gems = this.pieces.map((_, n) => { const m = new THREE.Mesh(gem(...COLORS[n]), paint); m.castShadow = true; m.userData = { from: [(n % 2 ? 1 : -1) * (2.9 + Math.floor(n / 4) * 0.9), 0.55, 4.2 + (n % 4 > 1 ? 1.4 : 0)], to: n < 5 ? [(n - 2) * 0.62, 2.9, 1.32] : [(n - 6) * 0.72, 5.85, 1.45] }; this.beast.add(m); return m; });
  }
  pose(t) { this.gems.forEach((m, i) => { const u = this.pieces[i].on, e = smooth(0, 0.85, u); arc(m, m.userData.from, m.userData.to, e, 2.2); m.rotation.y = u >= 1 ? 0 : t * 1.5 + i; m.scale.setScalar(1 - e * 0.35 + bump(u) * 0.5); }); const o = smooth(0, 1, this.open); this.beast.position.set(o * 9.5, Math.abs(Math.sin(this.open * PI * 5)) * 0.35 * (this.open < 1 ? 1 : 0), -10.5); this.beast.rotation.y = -o * 0.7; this.tail.rotation.z = -0.5 + Math.sin(t * 1.8) * 0.35; }
}
const chick = (k) => { k.ball(0.72, '#5f6fb8', { p: [0, 0.85, 0], s: [1, 1.2, 0.9], low: '#39427f', seg: 16, rows: 12 }).ball(0.58, '#ffffff', { p: [0, 0.78, 0.22], s: [0.95, 1.15, 0.85], low: '#e3eef7', seg: 14, rows: 10 }).add(new THREE.ConeGeometry(0.15, 0.36, 7), '#ff9d2e', { p: [0, 1.12, 0.8], r: [PI / 2, 0, 0] }); eyes(k, 1.32, 0.52, 0.09, 0.2); for (const s of [-1, 1]) k.ball(0.26, '#5f6fb8', { p: [s * 0.74, 0.85, 0], s: [0.4, 1.5, 0.8], r: [0, 0, s * 0.35], low: '#39427f' }).ball(0.22, '#ff9d2e', { p: [s * 0.3, 0.06, 0.3], s: [1, 0.4, 1.4] }); };
/** Hungry penguins in a bow. Every one gets a fish from the basket. */
export class Feeding extends Stop {
  speed = 1; aim = 0.5;
  constructor(i) {
    super(i); this.add(this.make((k) => k.cyl(1.3, 1, 1, '#d9a05a', { seg: 14, low: '#9a6236' }).add(new THREE.TorusGeometry(1.25, 0.13, 7, 20).rotateX(PI / 2), '#f0c98a', { p: [0, 1, 0] })), 2.7, 0, -4.6);
    const k = new Kit(), f = new Kit(); chick(k); f.ball(0.36, '#ff8a5a', { s: [1.4, 0.75, 0.55], low: '#d9502a' }).add(new THREE.ConeGeometry(0.28, 0.42, 4), '#ff8a5a', { p: [-0.62, 0, 0], r: [0, 0, -PI / 2], s: [1, 1, 0.35] }).ball(0.07, INK, { p: [0.3, 0.08, 0.17], low: INK }); const geo = k.geometry(), fish = f.geometry();
    this.birds = BOW.map(([x, , z]) => { const m = this.add(new THREE.Mesh(geo, paint), x, 0, z); m.castShadow = true; m.rotation.y = Math.atan2(-x, -4 - z) ; return m; }); this.fish = this.pieces.map((_, n) => { const m = this.add(new THREE.Mesh(fish, paint)); m.castShadow = true; m.userData.from = [2.7 + Math.cos(n * 0.9) * 0.6, 1.1 + (n > 5 ? 0.35 : 0), -4.6 + Math.sin(n * 0.9) * 0.6]; return m; });
  }
  pose(t) { this.fish.forEach((m, i) => { const u = this.pieces[i].on, [x, , z] = BOW[i]; m.visible = u < 0.75; arc(m, m.userData.from, [x * 0.92, 1.25, z + 0.3], smooth(0, 0.7, u), 3); m.rotation.set(0, i, u * 9); }); this.birds.forEach((m, i) => { const u = this.pieces[i].on; m.position.x = BOW[i][0] + Math.sign(BOW[i][0]) * smooth(0, 1, this.open) * 3; m.position.y = u >= 1 ? Math.abs(Math.sin(t * 4 + i)) * 0.5 : Math.abs(Math.sin(t * 2 + i)) * 0.06 + bump(u, 0.7) * 0.9; m.rotation.z = u >= 1 ? Math.sin(t * 4 + i) * 0.12 : Math.sin(t * 2 + i) * 0.04; }); }
}
/** A gate with eight sockets, each for a gem of its own colour. */
export class Door extends Carry {
  high = 1.6; aim = 0.4;
  constructor(i) {
    super(i); const z = -13; this.add(this.make((k) => { for (const s of [-1, 1]) k.add(new THREE.CylinderGeometry(1.2, 1.7, 8.6, 6), '#b8a5e8', { p: [s * 5, 4, 0], flat: true, low: '#6f5fb0' }).add(new THREE.ConeGeometry(1.2, 2.6, 6), ICE, { p: [s * 5, 9.6, 0], flat: true, low: ICE_LOW }); k.box(9.4, 1.4, 1.8, '#b8a5e8', { p: [0, 7, 0], low: '#8a78cc' }).add(star(0.85, 0.3), GOLD, { p: [0, 7.75, 1] }); }), 0, 0, z);
    const at = this.pieces.map((_, n) => [(n % 4 - 1.5) * 1.75, n < 4 ? 4.8 : 2.4]); this.leaves = [-1, 1].map((s) => { const g = this.add(new THREE.Group(), 0, 0, z); g.add(this.make((k) => { k.round(3.9, 7.1, 0.7, 0.1, '#6fc4d8', { p: [s * 1.96, 3.5, 0], low: '#3a7fa8' }); at.forEach(([x, y], n) => { if (Math.sign(x) === s) k.cyl(0.68, 0.68, 0.2, '#ffffff', { centered: true, p: [x, y, 0.38], r: [PI / 2, 0, 0], seg: 18 }).cyl(0.52, 0.52, 0.24, COLORS[n][1], { centered: true, p: [x, y, 0.39], r: [PI / 2, 0, 0], seg: 18, low: COLORS[n][1] }); }); })); return g; });
    this.carry(this.pieces.map((_, n) => [(k) => k.add(new THREE.OctahedronGeometry(0.62), COLORS[n][0], { flat: true, low: COLORS[n][1], s: [0.85, 1.05, 0.6] }), [(n % 2 ? 1 : -1) * (3.4 + Math.floor(n / 4)), 0.75, -4 - (n % 4 > 1 ? 1.7 : 0)], [at[n][0], at[n][1], z + 0.62]]));
  }
  after() { const o = smooth(0, 1, this.open) * 3.6; this.leaves.forEach((g, n) => { g.position.x = (n ? 1 : -1) * o; g.visible = this.open < 1; }); this.things.forEach((m, i) => { if (this.open > 0) { m.position.x += Math.sign(m.userData.to[0]) * o; m.visible = this.open < 1; } }); }
}
/** A dark cave. Fireflies find their lamps, and then the crystals light up. */
export class Fireflies extends Stop {
  speed = 1.3;
  constructor(i) {
    super(i); const rock = '#6f6fb0', low = '#3a3a70'; this.add(this.make((k) => { for (const s of [-1, 1]) for (const [x, y, z, r] of [[6.6, 1.5, 0, 2.6], [6, 4.8, -0.2, 2.2], [4.2, 7.4, -0.3, 2]]) k.add(new THREE.IcosahedronGeometry(r, 1), rock, { p: [s * x, y, z], flat: true, low }); k.add(new THREE.IcosahedronGeometry(2.2, 1), rock, { p: [0, 8.4, -0.4], s: [1.6, 0.8, 1], flat: true, low }); }), 0, 0, -14);
    const spike = (c, l) => new Kit().add(new THREE.ConeGeometry(0.42, 1.9, 5), c, { flat: true, low: l }).geometry(); this.off = new THREE.MeshLambertMaterial({ vertexColors: true, color: '#7a78a0' });
    this.spikes = [[-4.6, 5.2, 0.6], [4.5, 5, 0.7], [-2.4, 7, 0.5], [2.6, 7.2, 0.5], [-5, 2.2, 0.8], [5.1, 2.4, 0.8]].map(([x, y, r], n) => { const m = this.add(new THREE.Mesh(spike('#9ff0ff', '#ff9ae0'), this.off), x, y, -12.1); m.rotation.set(1.1, 0, -Math.sign(x) * r); return m; });
    const jar = new Kit().cyl(0.62, 0.8, 0.6, '#8a5a6a', { low: '#4f3348', seg: 9 }).cyl(0.42, 0.42, 0.12, GOLD, { p: [0, 1.75, 0], seg: 12 }).geometry(), glass = new Kit().cyl(0.5, 0.42, 1.1, '#dff6ff', { p: [0, 0.62, 0], seg: 12, low: '#b8e3ff' }).geometry(), fly = new Kit().ball(0.24, '#fff6b0', { low: '#ffd84a' }).geometry(), halo = new THREE.MeshBasicMaterial({ color: '#ffe98a', transparent: true, opacity: 0.32, depthWrite: false }), ball = new THREE.SphereGeometry(0.75, 14, 10);
    this.flies = BOW.map(([x, , z]) => { const j = this.add(new THREE.Mesh(jar, paint), x, 0, z); j.castShadow = true; const c = this.add(new THREE.Mesh(glass, see), x, 0, z); c.renderOrder = 3; const f = this.add(new THREE.Group()); f.userData = { j, c }; f.add(new THREE.Mesh(fly, glow), new THREE.Mesh(ball, halo)); return f; });
  }
  pose(t) { this.flies.forEach((f, i) => { const u = this.pieces[i].on, [x0, , z] = BOW[i], x = x0 + Math.sign(x0) * smooth(0, 1, this.open) * 3, a = t * 0.7 + i * 1.9; f.userData.j.position.x = f.userData.c.position.x = x; arc(f, [Math.sin(a) * 3.4, 4 + Math.sin(a * 1.7) * 1.1, -8 + Math.cos(a * 0.9) * 2.6], [x, 1.2, z], smooth(0, 1, u), 1); f.scale.setScalar(u >= 1 ? 1.15 + Math.sin(t * 3 + i) * 0.12 : 0.75 + Math.sin(t * 5 + i) * 0.15); }); this.spikes.forEach((m, i) => { m.material = this.open > 0.1 + i * 0.1 ? glow : this.off; }); }
}

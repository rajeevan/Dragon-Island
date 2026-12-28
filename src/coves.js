// The places on Odd and Even Caves, Mystery Island, Pattern Reef and Graph Garden. Each island has its own six.
import * as THREE from 'three';
import { Floats } from './bazaar.js';
import { star } from './clothes.js';
import { Carry } from './errands.js';
import { Kit, glow, paint } from './kit.js';
import { ACROSS, BESIDE, BOW, PIECES, Stop, eyes } from './stop.js';
import { smooth } from './util.js';
import { Build } from './wonders.js';

const INK = '#3a2115', WHITE = '#ffffff', GOLD = '#ffd15a', GOLD_LOW = '#e0922a', PI = Math.PI;
const COLORS = [['#f2385a', '#a5173a'], ['#22a7c4', '#11607a'], ['#ffc62e', '#e0851a'], ['#7bbf35', '#3f7f1f'], ['#9a5fd0', '#5f3596'], ['#ff8a3a', '#c9541a'], ['#ff8fb8', '#d95a8c'], ['#4f7fe0', '#2a4a9a']];
const shapeOf = (fn) => { const k = new Kit(); fn(k); return k.geometry(); };
const smile = (k, y, z, r = 0.15) => k.add(new THREE.TorusGeometry(r, 0.035, 5, 10, PI), INK, { p: [0, y, z], r: [0, 0, PI], low: INK });
const dimmed = () => new THREE.MeshLambertMaterial({ vertexColors: true, color: '#8a86a8' });
const bump = (u, a = 0.8) => Math.sin(smooth(a, 1, u) * PI);

// ---- What stands in the way

export const bat = () => shapeOf((k) => {
  const c = '#6a5aa0', low = '#352a5f'; k.ball(0.62, c, { p: [0, 0.95, 0], s: [1, 1.05, 0.9], low, seg: 16, rows: 12 }).ball(0.4, '#c8b8f0', { p: [0, 0.82, 0.3], s: [1, 1.1, 0.6], low: '#9a88d0', seg: 12, rows: 8 }); eyes(k, 1.15, 0.5, 0.09, 0.22); smile(k, 0.9, 0.56, 0.12);
  for (const s of [-1, 1]) { k.add(new THREE.ConeGeometry(0.2, 0.5, 6), c, { p: [s * 0.32, 1.66, 0], r: [0, 0, -s * 0.25], low }).add(new THREE.ConeGeometry(0.045, 0.14, 4), WHITE, { p: [s * 0.09, 0.78, 0.58], r: [PI, 0, 0], low: WHITE }); k.group({ p: [s * 0.55, 1, -0.05], r: [0, 0, s * 0.45] }, () => { for (let n = 0; n < 3; n++) k.ball(0.32, c, { p: [s * (0.25 + n * 0.3), -n * 0.12, 0], s: [1, 0.75, 0.12], low, seg: 10, rows: 7 }); }); k.ball(0.13, '#ffb04a', { p: [s * 0.22, 0.32, 0.1], s: [1, 0.6, 1.3], seg: 8, rows: 6 }); }
});
export const ghost = () => shapeOf((k) => {
  k.add(new THREE.LatheGeometry([[0.78, 0], [0.82, 0.5], [0.8, 1.1], [0.62, 1.6], [0.32, 1.92], [0, 2]].map((p) => new THREE.Vector2(...p)), 18), WHITE, { p: [0, 0.22, 0], low: '#cfd8f0' });
  for (let n = 0; n < 7; n++) { const a = n * 0.8976; k.ball(0.24, WHITE, { p: [Math.sin(a) * 0.68, 0.24, Math.cos(a) * 0.68], low: '#cfd8f0', seg: 8, rows: 6 }); }
  eyes(k, 1.45, 0.7, 0.1, 0.24); k.ball(0.13, INK, { p: [0, 1.08, 0.78], s: [1, 1.3, 0.5], low: INK, seg: 8, rows: 6 }); for (const s of [-1, 1]) k.ball(0.11, '#ffb0c8', { p: [s * 0.44, 1.2, 0.7], s: [1, 0.6, 0.4], seg: 8, rows: 6, low: '#ffb0c8' }).ball(0.2, WHITE, { p: [s * 0.82, 1.05, 0.1], s: [1, 0.7, 0.7], low: '#cfd8f0', seg: 8, rows: 6 });
});
export const octopus = () => shapeOf((k) => {
  const c = '#ff8f7a', low = '#d9504a'; k.ball(0.8, c, { p: [0, 1.25, -0.1], s: [1, 1.15, 1], low, seg: 18, rows: 13 }); eyes(k, 1.2, 0.68, 0.1, 0.26); smile(k, 0.92, 0.74, 0.13);
  for (let n = 0; n < 8; n++) { const a = n * 0.785; for (let j = 0; j < 3; j++) k.ball(0.22 - j * 0.04, c, { p: [Math.sin(a) * (0.55 + j * 0.3), 0.3 - j * 0.07, Math.cos(a) * (0.55 + j * 0.3)], low, seg: 8, rows: 6 }); }
  for (const [x, y, z] of [[0.35, 1.8, 0.45], [-0.4, 1.7, 0.5], [0.1, 2.1, 0.3]]) k.ball(0.09, '#ffd0c4', { p: [x, y, z], low: '#ffd0c4', seg: 6, rows: 5 });
});
export const snail = () => shapeOf((k) => {
  k.ball(0.45, '#c8e07a', { p: [0, 0.38, 0.1], s: [0.9, 0.7, 2.2], low: '#8aa848', seg: 14, rows: 10 }).ball(0.34, '#c8e07a', { p: [0, 0.78, 0.78], low: '#8aa848', seg: 12, rows: 9 }); eyes(k, 0.9, 1.08, 0.08, 0.15); smile(k, 0.68, 1.1, 0.1);
  for (const s of [-1, 1]) k.cyl(0.035, 0.045, 0.45, '#a8c060', { p: [s * 0.14, 1.02, 0.78], r: [0, 0, -s * 0.25], seg: 5 }).ball(0.08, '#a8c060', { p: [s * 0.26, 1.48, 0.78], seg: 6, rows: 5 });
  k.group({ p: [0, 1.05, -0.35], r: [0, PI / 2, 0] }, () => { for (let n = 0; n < 3; n++) k.add(new THREE.TorusGeometry(0.62 - n * 0.2, 0.2 - n * 0.04, 8, 18), n % 2 ? '#ffb04a' : '#d9703a', { p: [0, -n * 0.04, 0], low: '#a8432a' }); k.ball(0.62, '#f0905a', { s: [0.55, 1, 1], low: '#a8432a', seg: 14, rows: 10 }); });
});

// ---- Things to hop on in the river

const domino = (n) => shapeOf((k) => { k.round(2.6, 0.5, 1.7, 0.12, WHITE, { p: [0, -0.1, 0], low: '#d8d0e8' }).box(0.08, 0.04, 1.4, INK, { p: [0, 0.4, 0], low: INK }); const spots = [[[0, 0]], [[-0.3, -0.3], [0.3, 0.3]], [[-0.3, -0.3], [0, 0], [0.3, 0.3]], [[-0.3, -0.3], [0.3, 0.3], [-0.3, 0.3], [0.3, -0.3]]]; [n % 4, (n + 1) % 4].forEach((v, s) => spots[v].forEach(([x, z]) => k.cyl(0.13, 0.13, 0.05, INK, { p: [(s ? 0.65 : -0.65) + x, 0.39, z], seg: 10, low: INK }))); });
const qblock = (c, low) => shapeOf((k) => { k.round(1.9, 1.1, 1.9, 0.14, c, { p: [0, 0.1, 0], low }); const q = '#fff4dc'; k.add(new THREE.TorusGeometry(0.3, 0.09, 6, 12, PI * 1.4), q, { p: [0, 0.68, 0.12], r: [-PI / 2, 0, -0.2 - PI * 0.2], low: q }).box(0.16, 0.06, 0.26, q, { p: [0.03, 0.64, -0.3], low: q }).cyl(0.1, 0.1, 0.06, q, { p: [0.03, 0.64, -0.6], seg: 8, low: q }); });
const starfish = (c, low) => shapeOf((k) => { k.add(star(1.35, 0.28, 5, 0.42), c, { p: [0, 0.05, 0], r: [-PI / 2, 0, 0], low }); for (let n = 0; n < 10; n++) { const a = n * 0.628, r = 0.3 + (n % 2) * 0.45; k.ball(0.08, '#fff0c8', { p: [Math.sin(a) * r, 0.32, Math.cos(a) * r], seg: 6, rows: 4, low: '#fff0c8' }); } });
const pumpkin = (c, low) => shapeOf((k) => { for (let n = 0; n < 8; n++) { const a = n * 0.785; k.ball(0.7, c, { p: [Math.sin(a) * 0.62, 0.15, Math.cos(a) * 0.62], s: [0.75, 0.9, 0.75], low, seg: 12, rows: 9 }); } k.ball(0.9, c, { p: [0, 0.2, 0], s: [1, 0.85, 1], low, seg: 14, rows: 10 }).cyl(0.12, 0.16, 0.5, '#5f8a2a', { p: [0, 0.8, 0], seg: 6 }).ball(0.3, '#7dbf3c', { p: [0.3, 1, 0], s: [1.4, 0.3, 0.9], seg: 8, rows: 5 }); });

/** Sleeping things that light up one by one, and bounce at the end. `make(k, n)` draws the one at place `n`. */
class Lights extends Stop {
  speed = 0.8;
  constructor(i, at, make) { super(i); this.off = dimmed(); this.things = at.map((p, n) => { const m = this.make((k) => make(k, n), this.off); m.rotation.y = -Math.sign(p[0]) * 0.45; return this.add(m, ...p); }); }
  pose(t) { this.things.forEach((m, i) => { const u = this.pieces[i].on, lit = u > 0, beat = lit ? Math.abs(Math.sin(t * 2.6 + i * 0.8)) * smooth(0.6, 1, u) : 0; m.material = lit ? glow : this.off; m.position.y = Math.sin(smooth(0, 0.8, u) * PI) * 1.2 + Math.abs(Math.sin(this.open * PI * 3)) * (this.open < 1 ? 0.6 : 0); m.scale.set(1, 0.95 + beat * 0.1, 1); }); }
}

// ---- Odd and Even Caves

/** The cave troll's socks go on a washing line, two by two. */
export class Socks extends Carry {
  high = 2.2; aim = 2.6;
  constructor(i) {
    super(i); const x = 5.4, z = -9.5;
    this.add(this.make((k) => { for (const s of [-1, 1]) k.cyl(0.12, 0.15, 3.4, '#8a6a4a', { p: [0, 0, s * 3.2], seg: 8, low: '#5a3f2a' }); k.cyl(0.03, 0.03, 6.4, WHITE, { centered: true, p: [0, 3.15, 0], r: [PI / 2, 0, 0], seg: 4 }); }), x, 0, z);
    this.add(this.make((k) => { k.cyl(0.85, 0.7, 0.9, '#c98f52', { seg: 14, low: '#7d5230' }).add(new THREE.TorusGeometry(0.85, 0.08, 6, 16).rotateX(PI / 2), '#a8703a', { p: [0, 0.9, 0] }); }), 2.4, 0, -5);
    const sock = (c, low) => (k) => k.round(0.34, 0.95, 0.2, 0.08, c, { p: [0, -0.95, 0], low }).round(0.34, 0.3, 0.55, 0.1, c, { p: [0, -1.1, 0.16], low }).box(0.36, 0.14, 0.22, WHITE, { p: [0, -0.18, 0], low: '#e8e0e8' });
    this.carry(this.pieces.map((_, n) => [sock(...COLORS[[0, 1, 2, 4][n >> 1]]), [2.2 + (n % 3) * 0.2, 0.9, -5 + (n % 2) * 0.2], [x, 3.12, z - 2.8 + n * 0.8 + (n >> 1) * 0.1]]));
  }
}
/** A stone arch over the path. Every answer puts a stone back. */
export class Archway extends Build {
  constructor(i) {
    super(i); const S = '#9a8ac0', L = '#5f4f8a', stone = (x, y, w = 1.5, h = 1.45) => (k) => k.round(w, h, 1.5, 0.18, S, { p: [x, y, 0], low: L });
    this.build(0, -12.5, [
      [stone(-3, 0.72), [-6, 0, 0]], [stone(3, 0.72), [6, 0, 0]], [stone(-3, 2.2), [-6, 3, 0]], [stone(3, 2.2), [6, 3, 0]], [stone(-2.9, 3.65), [-6, 6, 0]], [stone(2.9, 3.65), [6, 6, 0]],
      [(k) => { k.round(2.1, 1.2, 1.5, 0.2, S, { p: [-1.5, 4.9, 0], r: [0, 0, 0.32], low: L }).round(2.1, 1.2, 1.5, 0.2, S, { p: [1.5, 4.9, 0], r: [0, 0, -0.32], low: L }); }, [0, 9, 0]],
      [(k) => { k.round(1.4, 1.5, 1.6, 0.2, '#ffd15a', { p: [0, 5.3, 0], low: GOLD_LOW }); for (const [x, y] of [[-0.3, 0.35], [0.3, -0.35]]) k.cyl(0.17, 0.17, 0.1, INK, { centered: true, p: [x, 5.3 + y, 0.8], r: [PI / 2, 0, 0], seg: 10, low: INK }); }, [0, 10, 0]],
    ], 0);
  }
}
class Dominoes extends Floats { roll = 0.03; constructor(i) { super(i, [0, 1, 2, 3].map(domino)); } }
/** Crystals in the dark cave light up one by one. */
export class CaveCrystals extends Lights {
  constructor(i) { const HUES = [['#8fe0e8', '#3a8fb8'], ['#c8a8f4', '#7a5fc0'], ['#ffb0dc', '#b85f9a'], ['#a8f0b8', '#3f9a6a']]; super(i, BOW, (k, n) => { const [c, low] = HUES[n % 4]; for (const [x, z, h, r, tilt] of [[0, 0, 2.3, 0.5, 0], [0.55, 0.2, 1.4, 0.34, -0.35], [-0.5, 0.1, 1.6, 0.36, 0.3]]) k.group({ p: [x, 0, z], r: [0, 0, tilt] }, () => k.cyl(r, r * 0.9, h, c, { seg: 6, low }).add(new THREE.ConeGeometry(r, r * 1.5, 6), WHITE, { p: [0, h + r * 0.75, 0], low: c })); }); }
}
/** A dinosaur skeleton, bone by bone. At the end it gives a little roar and a hop. */
export class Dino extends Build {
  constructor(i) {
    super(i); const B = '#fff4dc', L = '#d8c4a0', bone = (a, b, r = 0.16) => (k) => { const [x1, y1, z1] = a, [x2, y2, z2] = b, d = Math.hypot(x2 - x1, y2 - y1, z2 - z1), m = new THREE.Vector3(x2 - x1, y2 - y1, z2 - z1).normalize(), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), m), e = new THREE.Euler().setFromQuaternion(q); k.cyl(r, r, d, B, { centered: true, p: [(x1 + x2) / 2, (y1 + y2) / 2, (z1 + z2) / 2], r: [e.x, e.y, e.z], seg: 7, low: L }).ball(r * 1.6, B, { p: a, low: L, seg: 8, rows: 6 }).ball(r * 1.6, B, { p: b, low: L, seg: 8, rows: 6 }); };
    const up = [0, 8, 0];
    this.build(5.4, -10.5, [
      [(k) => { bone([-0.9, 0, 0.6], [-0.7, 1.9, 0.4], 0.2)(k); bone([-0.9, 0, -0.6], [-0.7, 1.9, -0.4], 0.2)(k); }, [-5, 0, 0]], [(k) => { bone([0.9, 0, 0.6], [0.7, 1.9, 0.4], 0.2)(k); bone([0.9, 0, -0.6], [0.7, 1.9, -0.4], 0.2)(k); }, [5, 0, 0]],
      [bone([-1.4, 2.2, 0], [1.4, 2.4, 0], 0.22), up], [(k) => { for (let n = 0; n < 4; n++) k.add(new THREE.TorusGeometry(0.62 - n * 0.06, 0.07, 6, 14, PI).rotateY(PI / 2), B, { p: [-0.9 + n * 0.6, 2.3, 0], r: [0, 0, PI], low: L }); }, up],
      [bone([1.4, 2.4, 0], [2.4, 3.8, 0], 0.18), [6, 6, 0]], [(k) => { k.round(1.3, 0.8, 0.8, 0.25, B, { p: [2.9, 3.85, 0], low: L }); for (const s of [-1, 1]) k.ball(0.15, INK, { p: [3.1, 4.2, s * 0.35], low: INK, seg: 8, rows: 6 }); for (let n = 0; n < 4; n++) k.add(new THREE.ConeGeometry(0.06, 0.18, 4), WHITE, { p: [2.55 + n * 0.22, 3.82, 0.36], r: [PI, 0, 0] }); }, [7, 8, 0]],
      [bone([-1.4, 2.2, 0], [-3.4, 1.2, 0], 0.16), [-7, 3, 0]], [(k) => { for (let n = 0; n < 5; n++) k.add(new THREE.ConeGeometry(0.2, 0.55, 5), '#ffe8c0', { p: [-1.1 + n * 0.55, 2.8 + Math.sin(n * 0.7) * 0.1, 0], low: L }); }, up],
    ], 3);
  }
  after(t) { const o = Math.sin(this.open * PI); this.whole.position.y = Math.abs(Math.sin(this.open * PI * 2)) * 0.6 * o; this.whole.rotation.set(0, -0.6 + Math.sin(this.open * 14) * 0.1 * o, 0); }
}

// ---- Mystery Island

/** Glowing footprints appear on the path, one pair for every answer. */
export class Footprints extends Stop {
  speed = 0.6;
  constructor(i) {
    super(i); const foot = shapeOf((k) => { k.ball(0.42, '#3fb8ff', { s: [0.8, 0.22, 1.2], low: '#1f78d0', seg: 12, rows: 6 }); for (let n = 0; n < 4; n++) k.ball(0.13, '#3fb8ff', { p: [-0.27 + n * 0.18, 0, 0.66 - Math.abs(n - 1.5) * 0.08], s: [1, 0.6, 1], low: '#1f78d0', seg: 6, rows: 4 }); });
    this.feet = this.pieces.map((_, n) => { const g = this.add(new THREE.Group(), Math.sin(n * 0.9) * 1.4, 0.2, -4 - n * 1.6); for (const s of [-1, 1]) { const m = new THREE.Mesh(foot, glow); m.position.set(s * 0.32, 0, s * 0.3); m.rotation.y = PI; g.add(m); } return g; });
    this.owl = this.add(this.make((k) => { k.ball(0.8, '#a8744a', { p: [0, 0.85, 0], s: [1, 1.15, 0.9], low: '#6a4428', seg: 16, rows: 12 }).ball(0.5, '#f4dcb8', { p: [0, 0.7, 0.38], s: [1, 1.1, 0.5], low: '#d8b890', seg: 12, rows: 9 }); for (const s of [-1, 1]) k.ball(0.28, WHITE, { p: [s * 0.3, 1.25, 0.55], s: [1, 1, 0.5], low: WHITE }).ball(0.13, INK, { p: [s * 0.28, 1.25, 0.68], low: INK }).add(new THREE.ConeGeometry(0.14, 0.4, 5), '#a8744a', { p: [s * 0.45, 1.85, 0], r: [0, 0, -s * 0.3], low: '#6a4428' }); k.add(new THREE.ConeGeometry(0.1, 0.24, 5), '#ffb02e', { p: [0, 1.02, 0.72], r: [PI * 0.6, 0, 0] }); }), 0.6, 0, -17.5);
  }
  pose(t) { this.feet.forEach((g, i) => { const u = smooth(0, 1, this.pieces[i].on); g.visible = u > 0; g.scale.setScalar(0.4 + u * 0.6 + bump(this.pieces[i].on) * 0.3 + (this.open > 0 && this.open < 1 ? Math.abs(Math.sin(t * 6 - i)) * 0.15 : 0)); }); const o = smooth(0, 1, this.open); this.owl.position.y = Math.abs(Math.sin(o * PI * 3)) * 0.8; this.owl.rotation.y = Math.sin(t * 1.3) * 0.3; }
}
/** A big puzzle on a stand. The pieces make a dragon. */
export class Jigsaw extends Build {
  constructor(i) {
    super(i); const sky = '#8fd4f6', grass = '#7dcf4a', G = '#4fb04a', GL = '#2f7a35', w = 1.5, tile = (cx, cy, fill, extra) => (k) => { k.round(w - 0.06, w - 0.06, 0.2, 0.08, fill, { p: [cx, cy, 0], low: fill }); k.ball(0.2, fill, { p: [cx + w / 2, cy, 0], s: [1, 1, 0.5], seg: 8, rows: 6, low: fill }); extra?.(k); };
    const X = (n) => -2.25 + n * w, top = 3.9, low = top - w;
    this.build(5.3, -10.8, [
      [tile(X(0), top, sky, (k) => k.ball(0.45, '#ffd23a', { p: [X(0) - 0.2, top + 0.2, 0.14], s: [1, 1, 0.3], low: '#ffb02e' })), [-6, 3, 4]],
      [tile(X(1), top, sky, (k) => k.add(new THREE.ConeGeometry(0.28, 0.9, 6), '#ffd15a', { p: [X(1) + 0.4, top - 0.2, 0.15], r: [0, 0, -0.3], low: GOLD_LOW })), [-3, 6, 4]],
      [tile(X(2), top, sky, (k) => k.add(new THREE.ConeGeometry(0.28, 0.9, 6), '#ffd15a', { p: [X(2) - 0.4, top - 0.2, 0.15], r: [0, 0, 0.3], low: GOLD_LOW })), [3, 6, 4]],
      [tile(X(3), top, sky, (k) => k.ball(0.38, WHITE, { p: [X(3), top + 0.1, 0.14], s: [1.6, 0.8, 0.3], low: '#dfe8ee' })), [6, 3, 4]],
      [tile(X(0), low, grass, (k) => k.ball(0.22, '#f2385a', { p: [X(0), low - 0.3, 0.14], s: [1, 1, 0.3] })), [-6, 0, 4]],
      [tile(X(1), low, G, (k) => { k.ball(0.32, WHITE, { p: [X(1) + 0.3, low + 0.2, 0.14], s: [1, 1, 0.3], low: WHITE }).ball(0.16, INK, { p: [X(1) + 0.35, low + 0.2, 0.22], s: [1, 1, 0.3], low: INK }); }), [-3, -2, 4]],
      [tile(X(2), low, G, (k) => { k.ball(0.32, WHITE, { p: [X(2) - 0.3, low + 0.2, 0.14], s: [1, 1, 0.3], low: WHITE }).ball(0.16, INK, { p: [X(2) - 0.35, low + 0.2, 0.22], s: [1, 1, 0.3], low: INK }); k.add(new THREE.TorusGeometry(0.3, 0.06, 5, 10, PI), INK, { p: [X(1.5), low - 0.45, 0.16], r: [0, 0, PI], low: INK }); }), [3, -2, 4]],
      [tile(X(3), low, grass, (k) => k.ball(0.22, '#ffc62e', { p: [X(3), low - 0.3, 0.14], s: [1, 1, 0.3] })), [6, 0, 4]],
    ], 3);
    this.stand = this.add(this.make((k) => { k.round(6.6, 3.5, 0.3, 0.1, '#c98f52', { p: [0, 1.75 + 1.5, -0.25], low: '#7d5230' }); for (const s of [-1, 1]) k.cyl(0.14, 0.18, 2.4, '#8a5a33', { p: [s * 2.6, 0, -0.3], seg: 7 }); }), 5.3, 0, -10.8); this.stand.rotation.y = this.whole.rotation.y = -0.55;
  }
  after(t) { const o = Math.sin(this.open * PI); this.whole.position.y = o * 0.4; this.whole.rotation.z = Math.sin(t * 9) * 0.03 * o; }
}
class Blocks extends Floats { constructor(i) { super(i, [qblock('#ffc62e', '#e0851a'), qblock('#22a7c4', '#11607a'), qblock('#ff8fb8', '#d95a8c')]); } }
/** The magician's rabbits hop back into the top hat. */
export class MagicHat extends Carry {
  high = 3.2; aim = 2.6; turns = 0;
  constructor(i) {
    super(i); const x = 5.2, z = -9.6;
    this.add(this.make((k) => { k.cyl(1.25, 1.25, 0.12, '#2f2650', { seg: 22, low: '#1a1430' }).cyl(1.35, 1.35, 0.14, '#2f2650', { p: [0, 2.6, 0], seg: 22 }).cyl(1.05, 1.15, 2.6, '#3b3060', { seg: 22, low: '#1a1430' }).cyl(1.12, 1.12, 0.4, '#f2385a', { p: [0, 0.5, 0], seg: 22, low: '#b81f40' }); k.cyl(0.95, 0.95, 0.05, '#120c20', { p: [0, 2.72, 0], seg: 20, low: '#120c20' }); for (let n = 0; n < 6; n++) k.add(star(0.18, 0.04), GOLD, { p: [Math.sin(n) * 1.17, 1.3 + (n % 3) * 0.4, Math.cos(n) * 1.17], r: [0, n, 0] }); }), x, 0, z);
    const rabbit = (c) => (k) => { k.ball(0.42, c, { p: [0, 0.4, 0], s: [1, 0.9, 1.1], low: '#d8d0e0', seg: 12, rows: 9 }).ball(0.3, c, { p: [0, 0.85, 0.22], low: '#d8d0e0', seg: 12, rows: 9 }); eyes(k, 0.92, 0.48, 0.06, 0.13); for (const s of [-1, 1]) k.ball(0.11, c, { p: [s * 0.12, 1.35, 0.15], s: [0.9, 3.2, 0.6], r: [0, 0, -s * 0.15], low: '#ffc0d0', seg: 8, rows: 6 }); k.ball(0.06, '#ff8fb8', { p: [0, 0.82, 0.52], seg: 6, rows: 4 }); };
    this.carry(this.pieces.map((_, n) => { const [px, , pz] = ACROSS[n]; return [rabbit(n % 3 ? WHITE : '#e8d8c8'), [px * 0.9, 0, pz + 2], [x + Math.sin(n * 2.4) * 0.5, 2.35, z + Math.cos(n * 2.4) * 0.45]]; }));
  }
}
/** Fog lies over the path. Every answer blows a cloud away, and a castle comes out. */
export class Fog extends Stop {
  speed = 1.1;
  constructor(i) {
    super(i); const puff = shapeOf((k) => { for (const [x, y, z, r] of [[0, 1.2, 0, 1.4], [1.3, 0.9, 0.3, 1.05], [-1.3, 0.9, 0.2, 1.1], [0.4, 2, -0.2, 1], [-0.6, 1.9, 0.2, 0.9]]) k.ball(r, '#eef0fa', { p: [x, y, z], low: '#c8cce0', seg: 12, rows: 8 }); });
    const see = new THREE.MeshLambertMaterial({ vertexColors: true, transparent: true, opacity: 0.92 }); this.see = see;
    this.puffs = ACROSS.map(([x, , z], n) => this.add(new THREE.Mesh(puff, see), x * 1.1, 0, z - 2 - (n % 4) * 0.5));
    this.castle = this.add(this.make((k) => { const S = '#e8d8f4', L = '#a890c8'; k.box(6, 3.2, 2.2, S, { low: L }); for (const x of [-3.2, 3.2, 0]) { const h = x ? 5 : 6.3; k.cyl(1, 1.1, h, S, { p: [x, 0, x ? 0 : -0.4], seg: 14, low: L }).add(new THREE.ConeGeometry(1.3, 2, 14), '#9a5fd0', { p: [x, h + 1, x ? 0 : -0.4], low: '#5f3596' }).cyl(0.03, 0.03, 0.9, INK, { p: [x, h + 2, x ? 0 : -0.4], seg: 4 }).box(0.6, 0.35, 0.03, '#ffd23a', { p: [x + 0.3, h + 2.5, x ? 0 : -0.4] }); } k.round(1.4, 2, 0.2, 0.3, '#7d5230', { p: [0, 1, 1.1], low: '#5a3f2a' }); }), 0, 0, -21);
  }
  pose(t) { this.puffs.forEach((m, i) => { const u = smooth(0, 1, this.pieces[i].on); m.visible = u < 1; m.position.y = u * 9 + Math.sin(t * 0.8 + i) * 0.15; m.scale.setScalar(Math.max(0.001, 1 - u * 0.8)); m.rotation.y = t * 0.1 + i; }); this.castle.position.y = Math.abs(Math.sin(this.open * PI * 2)) * 0.5 * (this.open < 1 ? 1 : 0); }
}

// ---- Pattern Reef

/** Pearls go from a clam onto a necklace, pink and white in turns. */
export class Pearls extends Carry {
  high = 2; aim = 2.8;
  constructor(i) {
    super(i); const x = 5.5, z = -10, cy = 3.2, r = 1.7;
    this.add(this.make((k) => { k.cyl(0.16, 0.2, cy + r + 0.3, '#c98f52', { seg: 8, low: '#7d5230' }).cyl(1, 1.2, 0.3, '#c98f52', { seg: 14, low: '#7d5230' }); k.add(new THREE.TorusGeometry(r, 0.04, 5, 36), '#d8c8a0', { p: [0, cy, 0.1] }); }), x, 0, z);
    this.add(this.make((k) => { k.add(new THREE.SphereGeometry(1, 16, 8, 0, 6.2832, 0, PI / 2), '#f0a8c0', { s: [1.1, 0.45, 1], low: '#c06888' }).add(new THREE.SphereGeometry(1, 16, 8, 0, 6.2832, 0, PI / 2), '#f0a8c0', { p: [0, 0.15, -0.6], r: [-1.1, 0, 0], s: [1.1, 0.45, 1], low: '#c06888' }); }), 2.4, 0, -5.2);
    this.carry(this.pieces.map((_, n) => { const a = PI - (n / (PIECES - 1)) * PI * 2 * 0.9 - 0.3; return [(k) => k.ball(0.3, n % 2 ? '#ffc0d8' : WHITE, { low: n % 2 ? '#e08aa8' : '#d8d8e8', seg: 14, rows: 10 }), [2.4 + Math.sin(n) * 0.3, 0.4, -5.2 + Math.cos(n) * 0.25], [x + Math.cos(a) * r, cy + Math.sin(a) * r, z + 0.15]]; }));
  }
}
/** A sandcastle, beside the path. */
export class Sandcastle extends Build {
  constructor(i) {
    super(i); const S = '#f3d391', L = '#c99a55', up = [0, 7, 0], tower = (x, z, h) => (k) => { k.cyl(0.6, 0.72, h, S, { p: [x, 1.5, z], seg: 12, low: L }); for (let n = 0; n < 6; n++) { const a = n * 1.047; k.box(0.3, 0.3, 0.3, S, { p: [x + Math.sin(a) * 0.5, 1.5 + h, z + Math.cos(a) * 0.5], low: L }); } };
    this.build(5.2, -10, [
      [(k) => k.round(4.2, 1.5, 3.2, 0.3, S, { low: L }), [-6, 0, 0]], [tower(-1.6, 1.1, 1.6), up], [tower(1.6, 1.1, 1.6), up], [tower(-1.6, -1.1, 1.9), up], [tower(1.6, -1.1, 1.9), up],
      [(k) => { k.cyl(0.95, 1.05, 2.4, S, { p: [0, 1.5, 0], seg: 16, low: L }); k.round(0.7, 1, 0.2, 0.2, '#a8703a', { p: [0, 1.5, 1.05], low: '#7d5230' }); }, up],
      [(k) => { k.add(new THREE.ConeGeometry(1.05, 1.4, 16), '#f0c070', { p: [0, 4.6, 0], low: L }); for (const [x, z] of [[-0.9, 1.6], [1.1, 1.8], [0.2, 1.9]]) k.ball(0.18, ['#ffb0c8', WHITE, '#a8e0f0'][Math.abs(Math.round(x)) % 3], { p: [x, 0.2, z], s: [1, 0.5, 1], seg: 8, rows: 5 }); }, up],
      [(k) => k.cyl(0.03, 0.03, 1.3, INK, { p: [0, 5.2, 0], seg: 4 }).box(0.7, 0.42, 0.03, '#f2385a', { p: [0.36, 6, 0] }), up],
    ], 3);
  }
}
class Starfish extends Floats { roll = 0.03; constructor(i) { super(i, [starfish('#ff8a3a', '#c9541a'), starfish('#ff8fb8', '#d95a8c'), starfish('#ffc62e', '#e0851a')]); } }
/** Sleepy coral that glows. */
export class Coral extends Lights {
  constructor(i) { const HUES = [['#ff8fb8', '#d95a8c'], ['#ffb04a', '#e0702a'], ['#8fe0e8', '#2fa8b0'], ['#c8a8f4', '#7a5fc0']]; super(i, BESIDE, (k, n) => { const [c, low] = HUES[n % 4]; for (const [x, z, h, tilt] of [[0, 0, 2.2, 0], [0.4, 0.1, 1.5, -0.5], [-0.45, -0.05, 1.7, 0.45], [0.1, 0.4, 1.2, 0.2]]) k.group({ p: [x, 0, z], r: [tilt * 0.3, 0, tilt] }, () => k.cyl(0.13, 0.22, h, c, { seg: 7, low }).ball(0.26, c, { p: [0, h, 0], seg: 9, rows: 7, low: c })); eyes(k, 0.9, 0.3, 0.06, 0.16); }); }
}
/** A lighthouse, ring by ring. At the end the light turns. */
export class Lighthouse extends Build {
  constructor(i) {
    super(i); const R = '#f2385a', RL = '#b81f40', W = '#fff4e8', WL = '#d8c8c8', up = [0, 10, 0], ring = (n) => (k) => k.cyl(1.5 - (n + 1) * 0.12, 1.5 - n * 0.12, 1.1, n % 2 ? W : R, { p: [0, 0.5 + n * 1.1, 0], seg: 18, low: n % 2 ? WL : RL });
    this.build(5.8, -11, [
      [(k) => k.cyl(2.2, 2.4, 0.5, '#9aa0a8', { seg: 18, low: '#5b6370' }), [-6, 0, 0]], [ring(0), up], [ring(1), up], [ring(2), up], [ring(3), up], [ring(4), up],
      [(k) => { k.cyl(1, 1, 0.15, '#3b3346', { p: [0, 6, 0], seg: 18 }); for (let n = 0; n < 8; n++) { const a = n * 0.785; k.cyl(0.05, 0.05, 1.3, '#3b3346', { p: [Math.sin(a) * 0.85, 6.1, Math.cos(a) * 0.85], seg: 4 }); } }, up],
      [(k) => k.add(new THREE.ConeGeometry(1.2, 1.2, 18), R, { p: [0, 8, 0], low: RL }).ball(0.2, GOLD, { p: [0, 8.65, 0], seg: 8, rows: 6 }), up],
    ], 3);
    this.lamp = new THREE.Mesh(new Kit().ball(0.6, '#fff0a0', { low: '#ffc93a', seg: 14, rows: 10 }).add(new THREE.ConeGeometry(0.9, 6, 12, 1, true).rotateZ(PI / 2), '#fff8c8', { p: [3.2, 0, 0], low: '#fff0a0' }).geometry(), glow); this.lamp.position.y = 6.8; this.whole.add(this.lamp);
  }
  after(t) { this.lamp.visible = this.open > 0.05 || this.pieces[7].on >= 1; this.lamp.rotation.y = t * 1.5; this.lamp.scale.setScalar(this.lamp.visible ? 1 : 0.001); }
}

// ---- Graph Garden

/** Bees fly from the hive to the flowers. */
export class Bees extends Carry {
  high = 2.8; aim = 1;
  constructor(i) {
    super(i);
    this.add(this.make((k) => { k.cyl(0.15, 0.18, 2.2, '#8a5a33', { seg: 7 }); for (let n = 0; n < 4; n++) k.cyl(0.85 - Math.abs(n - 1.3) * 0.2, 0.85 - Math.abs(n - 1.8) * 0.2, 0.42, '#ffd25a', { p: [0, 2.2 + n * 0.42, 0], seg: 14, low: '#d9a02a' }); k.ball(0.18, '#3a2115', { p: [0, 2.7, 0.75], s: [1, 1, 0.4], low: '#3a2115' }); }), -5.2, 0, -8.5);
    const flower = (n) => (k) => { const [c, low] = COLORS[n % 8]; k.cyl(0.06, 0.08, 1.6, '#4f9a35', { seg: 5 }); for (let p = 0; p < 6; p++) { const a = p * 1.047; k.ball(0.3, c, { p: [Math.sin(a) * 0.36, 1.65, Math.cos(a) * 0.36], s: [1, 0.35, 1], seg: 9, rows: 6, low }); } k.ball(0.24, '#fff0a0', { p: [0, 1.72, 0], s: [1, 0.6, 1], seg: 9, rows: 6 }); };
    const at = BESIDE.map(([x, , z]) => [x > 0 ? x : x + 0.4, 0, z]); at.forEach((p, n) => this.add(this.make(flower(n)), ...p));
    const bee = (k) => { k.ball(0.28, '#ffd23a', { s: [1, 0.9, 1.35], low: '#e0a020', seg: 12, rows: 9 }); for (const z of [-0.1, 0.18]) k.add(new THREE.TorusGeometry(0.27, 0.05, 5, 14).rotateY(0), '#3a2115', { p: [0, 0, z], s: [1, 0.92, 1], low: '#3a2115' }); for (const s of [-1, 1]) k.ball(0.2, WHITE, { p: [s * 0.22, 0.28, -0.05], s: [0.5, 0.2, 1], low: '#d8e8f0', seg: 8, rows: 5 }); eyes(k, 0.08, 0.32, 0.05, 0.11); };
    this.carry(at.map((p, n) => [bee, [-5.2 + (n % 3) * 0.2, 3, -8.5 + 0.8], [p[0], 2.1 + (n % 2) * 0.15, p[2]]]), { hidden: true });
  }
}
/** A scarecrow, beside the path. */
export class Scarecrow extends Build {
  constructor(i) {
    super(i); const up = [0, 8, 0], wood = '#a8703a', low = '#6d4426', straw = '#f0c94a';
    this.build(5.2, -9.8, [
      [(k) => k.cyl(0.14, 0.17, 3.6, wood, { seg: 7, low }), [-5, 0, 0]], [(k) => k.cyl(0.11, 0.11, 3.6, wood, { centered: true, p: [0, 3, 0], r: [0, 0, PI / 2], seg: 7, low }), [6, 3, 0]],
      [(k) => k.round(1.4, 1.5, 0.75, 0.25, '#4f8fe0', { p: [0, 2.75, 0], low: '#2a4a9a' }).round(0.3, 0.3, 0.05, 0.05, '#f2385a', { p: [0.35, 2.6, 0.38] }), up],
      [(k) => { for (const s of [-1, 1]) k.round(1.1, 0.5, 0.5, 0.2, '#4f8fe0', { p: [s * 1.1, 3, 0], low: '#2a4a9a' }); }, up],
      [(k) => { for (const s of [-1, 1]) for (let n = 0; n < 4; n++) k.add(new THREE.ConeGeometry(0.07, 0.55, 4), straw, { p: [s * 1.85, 2.9 + (n - 1.5) * 0.08, (n - 1.5) * 0.1], r: [0, 0, s * (PI / 2 + (n - 1.5) * 0.2)] }); }, [0, 0, 6]],
      [(k) => { k.ball(0.6, '#f4dcb0', { p: [0, 4.05, 0], low: '#c9a878', seg: 14, rows: 10 }); smile(k, 3.9, 0.56, 0.18); for (const s of [-1, 1]) k.round(0.18, 0.18, 0.05, 0.03, INK, { p: [s * 0.22, 4.2, 0.55], low: INK }); }, up],
      [(k) => k.cyl(0.95, 0.95, 0.1, '#e0b84a', { p: [0, 4.45, 0], seg: 18, low: '#a8802a' }).cyl(0.48, 0.55, 0.6, '#e0b84a', { p: [0, 4.5, 0], seg: 16, low: '#a8802a' }).cyl(0.56, 0.56, 0.16, '#f2385a', { p: [0, 4.55, 0], seg: 16 }), up],
      [(k) => { k.ball(0.25, '#3a2a4a', { p: [1.4, 3.75, 0], s: [1.3, 1, 1], low: '#1a1428' }).add(new THREE.ConeGeometry(0.08, 0.2, 4), '#ffb02e', { p: [1.72, 3.78, 0], r: [0, 0, -PI / 2] }); }, [8, 9, 0]],
    ], 3);
  }
}
class Pumpkins extends Floats { constructor(i) { super(i, [pumpkin('#ff9a2e', '#c9601a'), pumpkin('#ffb84a', '#d9802a'), pumpkin('#ff8a3a', '#b8501a')]); } }
/** Flower tiles stack up on a board in four rows: a real bar chart. */
export class FlowerRows extends Stop {
  speed = 0.8; aim = 2.6;
  constructor(i) {
    super(i); const x = 5.4, z = -10.5, H = [3, 1, 2, 2], at = []; H.forEach((h, c) => { for (let n = 0; n < h; n++) at.push([c, n]); });
    this.board = this.add(new THREE.Group(), x, 0, z); this.board.rotation.y = -0.55;
    this.board.add(this.make((k) => { k.round(5.6, 4.4, 0.25, 0.1, '#fff4dc', { p: [0, 0.6, -0.2], low: '#e0c898' }); for (const s of [-1, 1]) k.cyl(0.14, 0.17, 1.2, '#8a5a33', { p: [s * 2.4, 0, -0.3], seg: 7 }); for (let n = 0; n <= 3; n++) k.box(5, 0.04, 0.05, '#d8c4a0', { p: [0, 1.15 + n * 1.05, -0.06] }); k.box(0.08, 3.8, 0.06, INK, { p: [-2.4, 1, -0.05], low: INK }).box(4.8, 0.08, 0.06, INK, { p: [0, 1.0, -0.05], low: INK }); }));
    this.tiles = this.pieces.map((_, n) => { const [c, h] = at[n], [col, low] = COLORS[[0, 1, 2, 4][c]], m = this.make((k) => { k.round(0.95, 0.95, 0.2, 0.12, WHITE, { low: '#e8e0e8' }); for (let p = 0; p < 5; p++) { const a = p * 1.257; k.ball(0.17, col, { p: [Math.sin(a) * 0.22, 0.47 + Math.cos(a) * 0.22, 0.12], s: [1, 1, 0.4], low, seg: 8, rows: 5 }); } k.ball(0.11, '#ffe08a', { p: [0, 0.47, 0.17], s: [1, 1, 0.5], seg: 8, rows: 5 }); }); m.userData.to = [-1.75 + c * 1.15, 1.06 + h * 1.05, 0.05]; this.board.add(m); return m; });
  }
  pose(t) { this.tiles.forEach((m, i) => { const u = this.pieces[i].on, d = (1 - smooth(0, 1, u)) ** 2, [x, y, z] = m.userData.to; m.visible = u > 0; m.position.set(x, y + d * 7, z + d * 2); m.rotation.z = d * 3; }); this.board.position.y = Math.abs(Math.sin(this.open * PI * 2)) * 0.4 * (this.open < 1 ? 1 : 0); }
}
/** Birds land on a fence, one for every answer. */
export class Fence extends Carry {
  high = 1.5; aim = 2.4; turns = 0;
  constructor(i) {
    super(i); const x = 5, z0 = -5, len = 8.4;
    this.add(this.make((k) => { for (let n = 0; n <= 6; n++) k.round(0.26, 1.7, 0.26, 0.06, '#e8d0a8', { p: [0, 0, -n * (len / 6)], low: '#a88a5a' }); for (const y of [0.55, 1.3]) k.box(0.12, 0.16, len, '#d8b888', { p: [0, y, -len / 2], low: '#a88a5a' }); }), x, 0, z0);
    const bird = (c, low) => (k) => { k.ball(0.34, c, { p: [0, 0.32, 0], s: [1, 0.95, 1.2], low, seg: 12, rows: 9 }).ball(0.24, c, { p: [0, 0.68, 0.18], low, seg: 10, rows: 8 }).add(new THREE.ConeGeometry(0.07, 0.2, 5), '#ffb02e', { p: [0, 0.66, 0.46], r: [PI / 2, 0, 0] }); eyes(k, 0.74, 0.36, 0.045, 0.1); for (const s of [-1, 1]) k.ball(0.2, low, { p: [s * 0.3, 0.32, -0.05], s: [0.3, 0.6, 1], seg: 8, rows: 5 }); };
    this.carry(this.pieces.map((_, n) => { const c = COLORS[n % 8]; return [bird(...c), [x - 4 + (n % 2) * 8, 9, z0 - n], [x, 1.72, z0 - 0.5 - n * (len - 1) / 7]]; }), { hidden: true });
  }
  after(t) { this.things.forEach((m, i) => { if (this.pieces[i].on >= 1) { m.rotation.y = -PI / 2 + Math.sin(t * 2 + i) * 0.4; m.position.y = 1.72 + Math.abs(Math.sin(t * 5 + i * 1.7)) * 0.08 * (this.open > 0 ? 1 : 0.3); } }); }
}

/** The six places of each new island, in order. The fourth crosses the river. */
export const COVES = {
  caves: [[null, bat], Socks, Archway, Dominoes, CaveCrystals, Dino],
  mystery: [[null, ghost], Footprints, Jigsaw, Blocks, MagicHat, Fog],
  reef: [[null, octopus], Pearls, Sandcastle, Starfish, Coral, Lighthouse],
  garden: [[null, snail], Bees, Scarecrow, Pumpkins, FlowerRows, Fence],
};

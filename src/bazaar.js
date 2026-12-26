// The places on Money Island and Measuring Island: a fruit stall, a wishing well, a toll gate, a money tree, a sunflower, pencils, a tape measure, a giraffe and a paper dragon.
import * as THREE from 'three';
import { Carry } from './errands.js';
import { Kit, glow, paint, paintTwoSided } from './kit.js';
import { BOW, PIECES, Stop, WATER, eyes } from './stop.js';
import { lerp, smooth } from './util.js';

const INK = '#3a2115', WOOD = '#c98f52', WOOD_LOW = '#7d5230', WHITE = '#ffffff', GOLD = '#ffc93a', GOLD_LOW = '#c98a1c', LEAF = '#63b52f', LEAF_LOW = '#34701a', PI = Math.PI;
const bump = (u, a = 0.8) => Math.sin(smooth(a, 1, u) * PI), total = (stop) => stop.pieces.reduce((n, p) => n + smooth(0, 1, p.on), 0);
const lathe = (points, seg = 16) => new THREE.LatheGeometry(points.map((p) => new THREE.Vector2(...p)), seg);
/** A coin that lies flat; `r` is its size. */
export const coin = (k, r, o = {}) => k.group(o, () => k.cyl(r, r, r * 0.22, GOLD, { centered: true, seg: 28, low: GOLD_LOW }).cyl(r * 0.76, r * 0.76, r * 0.25, '#ffe08a', { centered: true, seg: 28, low: '#ffd15a' }).box(r * 0.2, r * 0.28, r * 0.75, GOLD_LOW, { centered: true, low: GOLD_LOW }));

// ---- What stands in the way
export const pig = () => { const k = new Kit(), c = '#ff9fbe', low = '#d9608c'; k.ball(0.8, c, { p: [0, 0.95, 0], s: [1, 0.92, 1.15], low, seg: 18, rows: 13 }).cyl(0.3, 0.32, 0.25, '#ffb8d0', { centered: true, p: [0, 0.95, 0.98], r: [PI / 2, 0, 0], seg: 14, low }).box(0.5, 0.06, 0.13, INK, { p: [0, 1.66, 0], low: INK }); eyes(k, 1.28, 0.74, 0.09, 0.26); for (const s of [-1, 1]) { k.ball(0.06, INK, { p: [s * 0.1, 0.95, 1.1], low: INK, seg: 6, rows: 5 }).add(new THREE.ConeGeometry(0.2, 0.36, 5), c, { p: [s * 0.45, 1.68, 0.35], r: [0.3, 0, -s * 0.35], low }); for (const z of [-0.45, 0.45]) k.cyl(0.17, 0.19, 0.4, c, { p: [s * 0.42, 0, z], seg: 9, low }); } coin(k, 0.3, { p: [0, 1.98, 0], r: [0, 0, PI / 2] }); k.add(new THREE.TorusGeometry(0.15, 0.05, 6, 12), c, { p: [0, 1.1, -0.98], r: [0, PI / 2, 0], low }); return k.geometry(); };
export const caterpillar = () => { const k = new Kit(); for (let i = 0; i < 4; i++) { k.ball(0.42 - i * 0.02, i % 2 ? '#ffd23a' : '#7dcf4a', { p: [(i % 2 ? 0.12 : -0.12), 0.45 + (i === 1 ? 0.14 : 0), -0.35 - i * 0.55], low: i % 2 ? '#e0922a' : '#3f8a35', seg: 13, rows: 10 }); } k.ball(0.52, '#8fdc55', { p: [0, 0.72, 0.25], low: '#3f8a35', seg: 16, rows: 12 }); eyes(k, 0.86, 0.68, 0.09, 0.2); k.add(new THREE.TorusGeometry(0.16, 0.035, 5, 10, PI), INK, { p: [0, 0.6, 0.73], r: [0.1, 0, PI], low: INK }); for (const s of [-1, 1]) k.cyl(0.03, 0.04, 0.42, '#3f8a35', { p: [s * 0.18, 1.14, 0.2], r: [0, 0, -s * 0.3], seg: 5 }).ball(0.1, '#f2385a', { p: [s * 0.31, 1.58, 0.2], seg: 8, rows: 6 }); return k.geometry(); };

/** Things come up in the river, one by one, to hop on. */
export class Floats extends Stop {
  hop = true; speed = 0.9; roll = 0.05;
  constructor(i, shapes) { super(i); const [z0, len] = WATER; this.floats = this.pieces.map((_, n) => { const m = this.add(new THREE.Mesh(shapes[n % shapes.length], paintTwoSided), (n % 2 ? 1 : -1) * 0.85, 0, z0 - (n + 0.5) * (len / PIECES)); m.castShadow = m.receiveShadow = true; m.userData.turn = (n % 3 - 1) * 0.35; return m; }); }
  pose(t) { this.floats.forEach((m, i) => { const u = this.pieces[i].on, e = smooth(0, 0.7, u); m.visible = u > 0; m.position.y = -2.4 * (1 - e) + bump(u, 0.5) * 0.6 + Math.sin(t * 1.5 + i) * 0.04; m.rotation.set(Math.sin(t * 1.2 + i * 2) * this.roll, m.userData.turn + (1 - e) * 5, Math.sin(t * 1.4 + i) * this.roll); }); }
}

// ---- Money Island
/** Fruit goes from the crates onto the table of a market stall. */
export class Stall extends Carry {
  high = 1.6; aim = 3;
  constructor(i) {
    super(i); const x = 6.2, z = -9.6;
    this.add(this.make((k) => {
      k.round(5.6, 0.3, 2.2, 0.1, WOOD, { p: [0, 1.5, 0], low: WOOD_LOW }).box(5.3, 1.4, 1.8, '#2fa8c4', { low: '#16708c' }); for (const a of [-1, 1]) for (const b of [-1, 1]) k.cyl(0.11, 0.13, 4.6, WHITE, { p: [a * 2.6, 0, b * 1], seg: 8, low: '#d8cdbd' });
      for (let n = 0; n < 8; n++) k.box(0.74, 0.16, 3.1, n % 2 ? WHITE : '#f2385a', { p: [-2.59 + n * 0.74, 4.5, 0.25], r: [0.3, 0, 0], centered: true, low: n % 2 ? '#e3d9d0' : '#c9203f' }).ball(0.37, n % 2 ? WHITE : '#f2385a', { p: [-2.59 + n * 0.74, 4.03, 1.72], s: [1, 0.7, 0.3], low: n % 2 ? '#e3d9d0' : '#c9203f', seg: 9, rows: 6 });
    }), x, 0, z);
    this.add(this.make((k) => { for (const s of [0, 1]) k.box(1.7, 0.75, 1.4, WOOD, { p: [s * 1.95, 0, s * 0.4], low: WOOD_LOW }).box(1.45, 0.05, 1.15, WOOD_LOW, { p: [s * 1.95, 0.73, s * 0.4], low: WOOD_LOW }); }), 2.7, 0, -5.2);
    const ball = (c, low, s = [1, 0.95, 1]) => (k) => k.ball(0.36, c, { low, s, seg: 13, rows: 10 }).ball(0.12, LEAF, { p: [0.08, 0.36, 0], s: [1.4, 0.4, 0.8], low: LEAF_LOW, seg: 7, rows: 5 }), fruit = [ball('#f2385a', '#a5173a'), ball('#ff9d2e', '#d9641a'), ball('#ffd23a', '#d99a1c', [1, 0.8, 1.35]), ball('#9a5fd0', '#5f3596')];
    this.carry(this.pieces.map((_, n) => [fruit[n % 4], [2.35 + (n > 3 ? 1.95 : 0) + (n % 2) * 0.72, 1.05, -5.5 + (n > 3 ? 0.4 : 0) + (Math.floor(n / 2) % 2) * 0.62], [x - 2.1 + n * 0.6, 2.02, z + (n % 2 ? -0.35 : 0.4)]]));
  }
}
/** Coins fly into a wishing well. At the end a star comes out. */
export class Well extends Carry {
  high = 3.4; turns = 2; aim = 2.6;
  constructor(i) {
    super(i); const x = (this.x = 5.2), z = (this.z = -8.6);
    this.add(this.make((k) => { for (let n = 0; n < 24; n++) { const a = (n % 12) * 0.5236 + (n > 11 ? 0.26 : 0); k.round(0.95, 0.66, 0.5, 0.12, n % 3 ? '#c9b8a8' : '#b09a90', { p: [Math.sin(a) * 1.75, 0.4 + (n > 11 ? 0.68 : 0), Math.cos(a) * 1.75], r: [0, a, 0], low: '#8a7470' }); } k.cyl(1.5, 1.5, 0.2, '#5fc8e8', { p: [0, 0.55, 0], seg: 20, low: '#2f8fc0' }); for (const s of [-1, 1]) k.cyl(0.13, 0.15, 4.2, WOOD, { p: [s * 1.85, 0, 0], seg: 8, low: WOOD_LOW }); k.cyl(0.1, 0.1, 3.7, WOOD_LOW, { centered: true, p: [0, 3.1, 0], r: [0, 0, PI / 2], seg: 8 }).add(new THREE.ConeGeometry(3.2, 1.5, 4), '#f0602a', { p: [0, 4.75, 0], r: [0, PI / 4, 0], s: [1, 1, 0.75], low: '#ac3510' }); }), x, 0, z);
    this.carry(this.pieces.map((_, n) => [(k) => coin(k, 0.36, { r: [0.5, 0, 0] }), [1.9 + (n % 4) * 0.8, 0.12, -3.4 - Math.floor(n / 4) * 0.85], [x + Math.sin(n) * 0.6, 0.4, z + Math.cos(n) * 0.5]]));
    const s = new THREE.Shape(); for (let q = 0; q < 10; q++) { const a = q * 0.6283, r = q % 2 ? 0.42 : 0.9; s[q ? 'lineTo' : 'moveTo'](Math.sin(a) * r, Math.cos(a) * r); } this.star = this.add(new THREE.Mesh(new Kit().add(new THREE.ExtrudeGeometry(s, { depth: 0.2, bevelSize: 0.08, bevelThickness: 0.08 }), '#fff0a0', { low: '#ffc93a' }).geometry(), glow), x, 0, z);
  }
  after(t) { const o = smooth(0, 1, this.open); this.star.visible = o > 0; this.star.position.y = 0.6 + o * 5.6 + Math.sin(t * 2) * 0.2; this.star.scale.setScalar(0.2 + o); this.star.rotation.y = t * 1.6; }
}
/** A striped barrier over the path. It goes up a little with every payment. */
export class Toll extends Stop {
  speed = 0.7; aim = 1;
  constructor(i) {
    super(i); const z = -8.5; this.add(this.make((k) => {
      k.box(2.3, 3.2, 2.2, '#ffd9a0', { p: [6.4, 0, z], low: '#e0a060' }).add(new THREE.ConeGeometry(2.2, 1.5, 4), '#1f93b2', { p: [6.4, 3.9, z], r: [0, PI / 4, 0], low: '#11607a' }).box(1.5, 1.2, 0.2, '#6fc4e0', { p: [6.4, 1.5, z + 1.06], low: '#3f94b8' }).round(1.8, 0.16, 0.6, 0.06, WOOD, { p: [6.4, 1.42, z + 1.3], low: WOOD_LOW });
      k.box(0.8, 1.5, 0.8, '#5b6f80', { p: [4.3, 0, z], low: '#3f5262' }); k.box(0.6, 1.25, 0.6, '#5b6f80', { p: [-4.4, 0, z], low: '#3f5262' }); coin(k, 0.42, { p: [6.4, 3.05, z + 1.2], r: [PI / 2, 0, 0] });
    }));
    this.bar = this.add(new THREE.Group(), 4.3, 1.6, z); this.bar.add(this.make((k) => { for (let n = 0; n < 9; n++) k.box(0.96, 0.36, 0.3, n % 2 ? WHITE : '#f2385a', { p: [-0.5 - n * 0.96, 0, 0], centered: true, low: n % 2 ? '#dcd3c8' : '#b81f40' }); k.box(1, 0.7, 0.5, '#3f5262', { p: [0.7, 0, 0], centered: true }); }));
  }
  pose(t) { const n = total(this), moving = this.pieces.some((p) => p.on > 0 && p.on < 1); this.bar.rotation.z = -(n / PIECES) * 1.38 + (moving ? Math.sin(t * 26) * 0.012 : 0); }
}
/** A tree where coins grow. */
export class MoneyTree extends Stop {
  speed = 0.8; aim = 3.2;
  constructor(i) {
    super(i); const x = 6.2, z = -11.5; this.add(this.make((k) => { k.cyl(0.65, 1.15, 4.4, '#8a5a33', { p: [0, -0.3, 0], seg: 9, low: '#5f3d22' }); for (const [a, b, c, r] of [[0, 6.2, -0.4, 2.8], [2.2, 5, -0.2, 2], [-2.2, 5.1, -0.2, 2], [0.4, 4.6, 0.9, 1.8]]) k.ball(r, '#5fc07a', { p: [a, b, c], low: '#1f7a5a', seg: 16, rows: 11 }); }), x, 0, z);
    const g = new Kit(); coin(g, 0.62, { r: [PI / 2, 0, 0] }); const geo = g.geometry(); this.coins = [[-3, 4.7, 1.7], [-1.3, 5.6, 2.2], [0.5, 6.9, 2.1], [2.1, 5.6, 1.8], [-1.6, 7.4, 1.4], [0.2, 4.8, 2.8], [1.7, 4.2, 2], [3.4, 4.6, 1.5]].map(([a, b, c]) => { const m = this.add(new THREE.Mesh(geo, glow), x + a, b, z + c); m.userData.y = b; return m; });
  }
  pose(t) { this.coins.forEach((m, i) => { const u = this.pieces[i].on; m.visible = u > 0; m.scale.setScalar(Math.max(0.01, smooth(0, 0.7, u) + bump(u, 0.5) * 0.4)); m.rotation.y = Math.sin(t * 1.6 + i * 1.3) * (0.4 + this.open * 2.6); m.position.y = m.userData.y + Math.sin(t * 2 + i) * 0.05; }); }
}

// ---- Measuring Island
/** A sunflower grows next to a measuring pole. */
export class Sunflower extends Stop {
  speed = 0.8; aim = 3; tall = 1.05;
  constructor(i) {
    super(i); const x = 5.6, z = -10.5; this.at = [x, z];
    this.add(this.make((k) => { k.box(0.7, 10, 0.24, '#ffd982', { p: [2.1, 0, 0], low: '#f0b84a' }); for (let n = 1; n <= 18; n++) k.box(n % 2 ? 0.3 : 0.5, 0.07, 0.06, INK, { p: [1.95 - (n % 2 ? 0 : -0.1), n * 0.53, 0.15], low: INK }); k.ball(1.4, '#8a5a3a', { s: [1.2, 0.4, 1.2], low: '#5a3622', seg: 14, rows: 8 }); }), x, 0, z);
    this.stem = this.add(this.make((k) => k.cyl(0.2, 0.27, 1, LEAF, { seg: 9, low: LEAF_LOW })), x, 0.2, z); const leaf = new Kit().ball(0.7, '#7dcf4a', { p: [0.65, 0, 0], s: [1.15, 0.16, 0.55], low: LEAF_LOW, seg: 10, rows: 7 }).geometry();
    this.leaves = this.pieces.map((_, n) => { const m = this.add(new THREE.Mesh(leaf, paint), x, 0.7 + n * this.tall, z + 0.1); m.castShadow = true; m.rotation.set(0.3, n % 2 ? PI : 0, 0.35); return m; });
    this.head = this.add(this.make((k) => { for (let n = 0; n < 16; n++) { const a = n * 0.3927; k.ball(0.5, n % 2 ? '#ffd23a' : '#ffb82e', { p: [Math.cos(a) * 1.15, Math.sin(a) * 1.15, 0], s: [1.25, 0.6, 0.25], r: [0, 0, a], low: '#e0922a', seg: 9, rows: 7 }); } k.ball(0.9, '#8a5530', { s: [1, 1, 0.45], low: '#5a3418', seg: 18, rows: 10 }); eyes(k, 0.2, 0.36, 0.11, 0.28); k.add(new THREE.TorusGeometry(0.26, 0.05, 5, 12, PI), INK, { p: [0, -0.12, 0.42], r: [0, 0, PI], low: INK }); }), x, 0, z + 0.2);
  }
  pose(t) { const n = total(this), h = 0.9 + n * this.tall; this.stem.scale.y = h; this.head.position.y = h + 0.5; this.head.scale.setScalar(0.45 + n * 0.08); this.head.rotation.set(-0.1, Math.sin(t * 0.8) * 0.12, Math.sin(t * 1.3) * (0.06 + this.open * 0.16)); this.leaves.forEach((m, i) => { const u = this.pieces[i].on; m.visible = u > 0.3; m.scale.setScalar(Math.max(0.01, smooth(0.3, 1, u))); }); }
}
/** Pencils stand up around the clearing, from short to long. */
export class Pencils extends Stop {
  speed = 0.8;
  constructor(i) {
    super(i); const colors = [['#f2385a', '#b81f40'], ['#ff8a3a', '#c9541a'], ['#ffc93a', '#d9921c'], ['#63b52f', '#34701a'], ['#22a7c4', '#11607a'], ['#2f6fd0', '#1a4590'], ['#9a5fd0', '#5f3596'], ['#ff8fb8', '#d95a8c']];
    this.pencils = BOW.map(([x, , z], n) => { const h = 1.8 + n * 0.55, [c, low] = colors[n], m = this.make((k) => k.cyl(0.62, 0.62, h, c, { seg: 6, low, }).add(new THREE.ConeGeometry(0.62, 1.1, 6), '#f7d9a8', { p: [0, h + 0.55, 0], low: '#e0b070' }).add(new THREE.ConeGeometry(0.23, 0.42, 6), c, { p: [0, h + 0.93, 0], low: c }).cyl(0.65, 0.65, 0.22, '#d9dee6', { p: [0, 0.35, 0], seg: 6, low: '#a8b0bd' })); this.add(m, x, 0, z); m.userData.h = h + 1.2; return m; });
  }
  pose(t) { this.pencils.forEach((m, i) => { const u = this.pieces[i].on, e = smooth(0, 0.8, u); m.visible = u > 0; m.position.y = -m.userData.h * (1 - e) + bump(u, 0.6) * 0.5 + Math.abs(Math.sin(t * 5 + i * 0.8)) * 0.5 * smooth(0, 0.3, this.open) * (1 - smooth(0.8, 1, this.open)); m.rotation.y = (1 - e) * 5; }); }
}
/** A tape measure rolls out over the river. */
export class Tape extends Stop {
  speed = 0.8;
  constructor(i) {
    super(i); const [z0, len] = WATER, deep = len / PIECES; this.deep = deep;
    this.box = this.add(this.make((k) => { k.group({ r: [0, 0, PI / 2] }, () => k.cyl(1.5, 1.5, 1.1, '#f2385a', { centered: true, seg: 26, low: '#b81f40' }).cyl(1, 1, 1.2, '#ffd54a', { centered: true, seg: 26, low: '#e0922a' }).cyl(0.35, 0.35, 1.3, WHITE, { centered: true, seg: 16 })); }), 3.7, 1.4, z0 + 1.4);
    this.parts = this.pieces.map((_, n) => { const g = this.add(new THREE.Group(), 0, 0, z0 - n * deep), m = this.make((k) => { k.round(4.4, 0.26, deep + 0.06, 0.05, '#ffe08a', { p: [0, -0.12, -deep / 2], low: '#e0a83a' }); for (let q = 0; q < 4; q++) k.box(q ? 0.7 : 1.5, 0.04, 0.1, INK, { p: [-2.15 + (q ? 0.35 : 0.75), 0.01, -deep * (q / 4) - 0.1], low: INK }); for (const s of [-1, 1]) k.box(0.12, 0.05, deep, '#f2385a', { p: [s * 2.12, 0.01, -deep / 2], low: '#f2385a' }); }); g.add(m); return g; });
  }
  pose(t) { this.parts.forEach((g, i) => { const u = this.pieces[i].on; g.visible = u > 0; g.scale.z = Math.max(0.01, smooth(0, 0.8, u)); g.position.y = 0.02 + bump(u, 0.5) * 0.18; }); this.box.rotation.x = -total(this) * 1.4 + Math.sin(t) * 0.02; }
}
/** A giraffe gets a very long scarf. */
export class Giraffe extends Stop {
  speed = 0.8; aim = 3;
  constructor(i) {
    super(i); const x = 5.8, z = -10.2, C = '#ffcf6a', L = '#e09a3a', S = '#b5713f';
    const g = (this.giraffe = this.add(new THREE.Group(), x, 0, z)); g.rotation.y = -0.45; g.add(this.make((k) => { k.ball(1.25, C, { p: [0, 2.5, -0.7], s: [0.85, 0.85, 1.25], low: L, seg: 16, rows: 12 }).cyl(0.42, 0.62, 5.2, C, { p: [0, 2.7, 0.35], seg: 12, low: L }); for (const a of [-1, 1]) for (const b of [-1.6, 0.25]) k.cyl(0.22, 0.24, 2.3, C, { p: [a * 0.55, 0, b], seg: 8, low: L }).cyl(0.26, 0.28, 0.3, S, { p: [a * 0.55, 0, b], seg: 8 }); for (const [a, b, c] of [[0.95, 2.9, -0.5], [-0.95, 2.7, -0.9], [0.9, 2.2, -1.4], [-0.9, 3, -0.1]]) k.ball(0.3, S, { p: [a, b, c], s: [0.3, 1, 1], seg: 8, rows: 6 }); }));
    this.head = new THREE.Group(); this.head.position.set(0, 8.2, 0.5); g.add(this.head); this.head.add(this.make((k) => { k.ball(0.68, C, { p: [0, 0, 0.1], s: [0.9, 0.95, 1.1], low: L, seg: 14, rows: 11 }).ball(0.45, '#ffe6b0', { p: [0, -0.18, 0.75], s: [1, 0.8, 0.9], low: '#f0c070', seg: 12, rows: 9 }); eyes(k, 0.25, 0.62, 0.1, 0.32); for (const s of [-1, 1]) k.cyl(0.07, 0.08, 0.5, C, { p: [s * 0.26, 0.5, 0], seg: 6 }).ball(0.15, S, { p: [s * 0.26, 1.05, 0], seg: 8, rows: 6 }).ball(0.26, C, { p: [s * 0.78, 0.3, -0.05], s: [1.3, 0.5, 0.6], r: [0, 0, s * 0.3], low: L, seg: 8, rows: 6 }).ball(0.05, S, { p: [s * 0.14, -0.1, 1.12], seg: 6, rows: 4 }); k.add(new THREE.TorusGeometry(0.2, 0.035, 5, 10, PI), INK, { p: [0, -0.3, 1.1], r: [0.2, 0, PI], low: INK }); }));
    const colors = [['#f2385a', '#b81f40'], [WHITE, '#dcd3c8']]; this.rings = this.pieces.map((_, n) => { const m = this.make((k) => k.add(new THREE.TorusGeometry(0.62 - n * 0.018, 0.29, 9, 22).rotateX(PI / 2), colors[n % 2][0], { low: colors[n % 2][1] })); m.position.set(0, 3.75 + n * 0.5, 0.35); g.add(m); return m; });
    this.ends = this.make((k) => { for (const s of [-1, 1]) k.round(0.5, 1.9, 0.2, 0.08, s < 0 ? '#f2385a' : WHITE, { p: [s * 0.32, 2.75, 1.08], r: [-0.08, 0, s * 0.14], low: s < 0 ? '#b81f40' : '#dcd3c8' }); }); g.add(this.ends);
  }
  pose(t) { this.rings.forEach((m, i) => { const u = this.pieces[i].on, e = smooth(0, 0.8, u); m.visible = u > 0; m.scale.setScalar(Math.max(0.01, e) + (1 - e) * 1.6 * (u > 0 ? 1 : 0)); m.rotation.y = (1 - e) * 4; }); this.ends.visible = this.pieces[7].on > 0.6; this.head.rotation.set(Math.sin(t * 1.1) * 0.06 + this.open * 0.12, Math.sin(t * 0.7) * 0.2, Math.sin(t * 5) * 0.12 * this.open * (1 - smooth(0.9, 1, this.open))); this.head.position.y = 8.2 + Math.sin(t * 1.4) * 0.05; }
}
/** A long dragon of paper, that flies when it is whole. */
export class PaperDragon extends Stop {
  kind = 'fly'; speed = 1.1;
  constructor(i) {
    super(i); const colors = ['#f2385a', '#ff8a3a', '#ffc93a', '#63b52f', '#22a7c4', '#2f6fd0', '#9a5fd0', '#ff8fb8'];
    this.parts = this.pieces.map((_, n) => this.add(this.make((k) => {
      const r = 1.05 - n * 0.075; k.add(new THREE.CylinderGeometry(r, r * 0.92, 1.05, 8).rotateZ(PI / 2), colors[n], { flat: true, low: colors[n] }).add(new THREE.CylinderGeometry(r * 1.06, r * 1.06, 0.12, 8).rotateZ(PI / 2), '#fff4d8', { p: [0.5, 0, 0], low: '#fff4d8' }).add(new THREE.ConeGeometry(0.28, 0.7, 4), '#fff4d8', { p: [0, r + 0.2, 0], low: colors[n] });
      if (n === 0) { k.ball(0.9, colors[0], { p: [-0.95, 0.1, 0], s: [1.05, 0.95, 1], low: '#b81f40', seg: 14, rows: 10 }).round(0.9, 0.5, 0.95, 0.12, '#ffc93a', { p: [-1.85, -0.12, 0], low: '#e0922a' }); for (const s of [-1, 1]) k.ball(0.27, WHITE, { p: [-1.45, 0.62, s * 0.42], low: WHITE, seg: 10, rows: 8 }).ball(0.13, INK, { p: [-1.65, 0.65, s * 0.45], low: INK, seg: 8, rows: 6 }).add(new THREE.ConeGeometry(0.2, 0.9, 6), '#ffc93a', { p: [-0.7, 1.15, s * 0.45], r: [s * 0.35, 0, -0.5], low: '#e0922a' }); }
      if (n === 7) k.add(new THREE.ConeGeometry(0.55, 1.5, 4), '#ffc93a', { p: [1.2, 0, 0], r: [0, 0, PI / 2], s: [1, 1, 0.3], low: '#f2385a' });
    }, paintTwoSided)));
  }
  pose(t) {
    const o = smooth(0, 1, this.open); this.parts.forEach((m, i) => {
      const u = this.pieces[i].on, e = smooth(0, 1, u), [bx, , bz] = BOW[i], wave = t * 2.2 - i * 0.62, a = t * 0.7 - i * 0.17, r = 8.5;
      const line = [-4.6 + i * 1.22, 4.4 + Math.sin(wave) * 0.42, -9], ring = [Math.sin(a) * r, 7.6 + Math.sin(wave) * 0.7, -7 + Math.cos(a) * r];
      const to = line.map((v, q) => lerp(v, ring[q], o)); m.position.set(lerp(bx, to[0], e), lerp(0.95, to[1], e) + Math.sin(u * PI) * 1.4, lerp(bz, to[2], e)); m.rotation.set(0, lerp((1 - e) * 1.2, a + PI, o), Math.cos(wave) * 0.18 * e);
    });
  }
}

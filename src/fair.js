// The places on Weight Island and Story Island: a see-saw, a crane, a balloon, a bell, a big book, a castle, a puppet theatre and a campfire.
import * as THREE from 'three';
import { Kit, glow, paint, paintTwoSided } from './kit.js';
import { PIECES, Stop, eyes } from './stop.js';
import { lerp, smooth } from './util.js';

const INK = '#3a2115', WOOD = '#c98f52', WOOD_LOW = '#7d5230', WHITE = '#ffffff', RED = '#f2385a', RED_LOW = '#b81f40', GOLD = '#ffd15a', GOLD_LOW = '#e0922a', PI = Math.PI;
const bump = (u, a = 0.8) => Math.sin(smooth(a, 1, u) * PI), total = (stop) => stop.pieces.reduce((n, p) => n + smooth(0, 1, p.on), 0);
const arc = (m, from, to, u, high) => m.position.set(lerp(from[0], to[0], u), lerp(from[1], to[1], u) + Math.sin(u * PI) * high, lerp(from[2], to[2], u));

// ---- Animals
/** A small sitting animal. `ear` is [length, width, how far apart]. */
const animal = (c, low, belly, ear, snout = belly) => { const k = new Kit(); k.ball(0.5, c, { p: [0, 0.5, 0], s: [0.95, 1.05, 0.9], low, seg: 13, rows: 10 }).ball(0.36, belly, { p: [0, 0.46, 0.2], s: [0.9, 1, 0.75], low: belly, seg: 11, rows: 8 }).ball(0.42, c, { p: [0, 1.2, 0.06], low, seg: 14, rows: 10 }).ball(0.17, snout, { p: [0, 1.1, 0.42], s: [1.2, 0.85, 0.8], low: snout, seg: 9, rows: 7 }).ball(0.06, INK, { p: [0, 1.17, 0.55], low: INK, seg: 6, rows: 5 }); eyes(k, 1.3, 0.38, 0.06, 0.17); for (const s of [-1, 1]) k.ball(0.15, c, { p: [s * ear[2], 1.52 + ear[0] * 0.12, 0], s: [ear[1], ear[0], 0.5], r: [0, 0, -s * 0.2], low, seg: 8, rows: 7 }).ball(0.17, c, { p: [s * 0.27, 0.1, 0.24], s: [0.9, 0.6, 1.4], low, seg: 7, rows: 5 }).ball(0.13, c, { p: [s * 0.42, 0.62, 0.24], low, seg: 7, rows: 5 }); return k.geometry(); };
const bunny = () => animal(WHITE, '#d5dbe6', '#fff4f0', [2.5, 0.75, 0.17], '#ffd9e4'), bear = () => animal('#b5794a', '#7a4a28', '#e8c090', [1.1, 1.1, 0.32]);
export const hippo = () => { const k = new Kit(), c = '#a99ad0', low = '#6f5fa0'; k.ball(0.95, c, { p: [0, 0.9, -0.25], s: [1.05, 0.88, 1.1], low, seg: 18, rows: 12 }).ball(0.62, c, { p: [0, 1.25, 0.6], s: [1.05, 0.85, 0.9], low, seg: 14, rows: 10 }).ball(0.56, '#c4b6e6', { p: [0, 0.98, 1.05], s: [1.25, 0.75, 0.8], low: '#8a7ab8', seg: 14, rows: 10 }); eyes(k, 1.62, 0.95, 0.09, 0.27); for (const s of [-1, 1]) { k.ball(0.16, c, { p: [s * 0.46, 1.78, 0.4], low, seg: 8, rows: 6 }).ball(0.07, '#5f4f8a', { p: [s * 0.22, 1.18, 1.48], seg: 6, rows: 5 }).box(0.13, 0.16, 0.08, WHITE, { p: [s * 0.3, 0.6, 1.4], low: WHITE }); for (const z of [-0.85, 0.35]) k.cyl(0.27, 0.3, 0.5, c, { p: [s * 0.55, 0, z], seg: 9, low }); } return k.geometry(); };
/** A worm that looks out of a book. */
export const bookworm = () => { const k = new Kit(); k.box(1.5, 0.42, 1.25, '#2f8fc0', { low: '#1a5f8a' }).box(1.4, 0.3, 1.2, '#fff4d8', { p: [0.08, 0.06, 0.05], low: '#e8d4a8' }).box(1.35, 0.4, 1.1, RED, { p: [0.05, 0.42, 0], r: [0, 0.25, 0], low: RED_LOW }); for (let i = 0; i < 3; i++) k.ball(0.32, i % 2 ? '#ffd23a' : '#8fdc55', { p: [0, 0.95 + i * 0.36, 0], low: i % 2 ? '#e0922a' : '#3f8a35', seg: 12, rows: 9 }); k.ball(0.42, '#8fdc55', { p: [0, 2.05, 0.05], low: '#3f8a35', seg: 14, rows: 11 }); for (const s of [-1, 1]) k.add(new THREE.TorusGeometry(0.16, 0.035, 6, 14), INK, { p: [s * 0.18, 2.14, 0.46], low: INK }).ball(0.12, WHITE, { p: [s * 0.18, 2.14, 0.38], low: WHITE, seg: 9, rows: 7 }).ball(0.07, INK, { p: [s * 0.17, 2.14, 0.48], low: INK, seg: 7, rows: 5 }); k.add(new THREE.TorusGeometry(0.13, 0.03, 5, 10, PI), INK, { p: [0, 1.93, 0.42], r: [0, 0, PI], low: INK }); return k.geometry(); };
/** A barrel, and a boat of folded paper, to hop on in the river. */
export const barrel = (c = '#c98f52', low = '#7d5230') => { const k = new Kit(); k.add(new THREE.LatheGeometry([[0, -0.9], [1.05, -0.9], [1.35, -0.45], [1.35, -0.2], [1.12, 0.06], [0, 0.08]].map((p) => new THREE.Vector2(...p)), 16), c, { low }); for (const [y, r] of [[-0.1, 1.27], [-0.6, 1.3]]) k.add(new THREE.TorusGeometry(r, 0.07, 6, 22).rotateX(PI / 2), '#5b6f80', { p: [0, y, 0], low: '#3f5262' }); return k.geometry(); };
export const boat = (c = WHITE, low = '#c9d8e6') => { const k = new Kit(), w = 1.25, l = 1.55; const B = [[0, -0.75, -l * 0.62], [0, -0.75, l * 0.62]], T = [[-w, 0.12, 0], [0, 0.35, l], [w, 0.12, 0], [0, 0.35, -l]]; const tri = (a, b, d) => k.tris([a, b, d], c, { low }); tri(B[0], B[1], T[0]); tri(B[1], B[0], T[2]); tri(B[1], T[1], T[0]); tri(B[1], T[2], T[1]); tri(B[0], T[0], T[3]); tri(B[0], T[3], T[2]); k.tris([[-w, 0.05, 0], [0, 0.05, l * 0.9], [w, 0.05, 0]], '#fff4d8', { low: '#e8d4a8' }).tris([[w, 0.05, 0], [0, 0.05, -l * 0.9], [-w, 0.05, 0]], '#fff4d8', { low: '#e8d4a8' }); return k.geometry(); };

// ---- Weight Island
/** Rabbits jump on one end of a see-saw, until the bear on the other end goes up. */
export class Seesaw extends Stop {
  speed = 0.9; aim = 2.6;
  constructor(i) {
    super(i); const x = 5.4, z = -9.2; this.at = [x, z]; this.add(this.make((k) => k.add(new THREE.CylinderGeometry(0.35, 1.5, 1.5, 3), '#1f93b2', { p: [0, 0.75, 0], r: [0, PI / 6, 0], low: '#11607a' })), x, 0, z);
    this.plank = this.add(new THREE.Group(), x, 1.55, z); this.plank.add(this.make((k) => k.round(8, 0.26, 1.5, 0.1, WOOD, { low: WOOD_LOW }).cyl(0.16, 0.16, 1.7, GOLD, { centered: true, r: [PI / 2, 0, 0], seg: 12 }))); this.bear = new THREE.Mesh(bear(), paint); this.bear.castShadow = true; this.bear.scale.setScalar(1.75); this.bear.position.set(3.1, 0.12, 0); this.plank.add(this.bear);
    const geo = bunny(); this.bunnies = this.pieces.map((_, n) => { const m = this.add(new THREE.Mesh(geo, paint)); m.castShadow = true; m.scale.setScalar(0.78); m.userData.spot = [-3.6 + (n % 4) * 0.72, 0.12 + (n > 3 ? 0.95 : 0), n > 3 ? -0.1 : 0.12]; return m; });
  }
  pose(t) {
    const n = total(this), tilt = lerp(-0.27, 0.27, smooth(3, 8, n)) + Math.sin(t * 2.4) * 0.03 * this.open; this.plank.rotation.z = tilt; const [x, z] = this.at, c = Math.cos(tilt), s = Math.sin(tilt);
    this.bunnies.forEach((m, i) => { const u = this.pieces[i].on, [a, b, d] = m.userData.spot, from = [1.2 + (i % 4) * 0.95, 0, -3.6 - Math.floor(i / 4) * 1.1], to = [x + a * c - b * s, 1.55 + a * s + b * c, z + d]; arc(m, from, to, smooth(0, 1, u), 2.6); if (!u) m.position.y += Math.abs(Math.sin(t * 2.6 + i * 1.3)) * 0.12; m.rotation.set(0, lerp(0.2 - i * 0.1, 0.25, u), u >= 1 ? tilt : 0); });
    this.bear.rotation.z = Math.sin(t * 6) * 0.06 * this.open; this.bear.rotation.y = -0.3;
  }
}
/** A crane puts crates on a truck. */
export class Crane extends Stop {
  speed = 1.25; aim = 3.2;
  constructor(i) {
    super(i); const x = 8.6, z = -9.5; this.at = [x, z]; this.add(this.make((k) => { k.box(2, 0.6, 2, '#5b6f80', { low: '#3f5262' }); for (const a of [-1, 1]) for (const b of [-1, 1]) k.box(0.16, 8, 0.16, '#ffc62e', { p: [a * 0.5, 0.5, b * 0.5], low: '#d9921c' }); for (let n = 0; n < 7; n++) k.box(1.35, 0.13, 0.1, '#ffc62e', { p: [0, 1.4 + n, 0.5], r: [0, 0, n % 2 ? 0.7 : -0.7], centered: true, low: '#d9921c' }); }), x, 0, z);
    this.arm = this.add(new THREE.Group(), x, 8.5, z); this.arm.add(this.make((k) => k.box(0.6, 0.55, 8, '#ffc62e', { p: [0, 0, 3], centered: true, low: '#d9921c' }).box(1.3, 1.2, 1.4, RED, { p: [0, 0, -1.4], centered: true, low: RED_LOW }).box(1.3, 1.1, 1.3, '#8fd8f0', { p: [0, -0.75, 0.3], centered: true, low: '#4fa8c8' })));
    this.rope = this.add(this.make((k) => k.cyl(0.05, 0.05, 1, INK, { seg: 5, low: INK })));
    this.truck = this.add(new THREE.Group(), 3.9, 0, -11.5); this.truck.add(this.make((k) => { k.box(4.4, 0.35, 2.3, '#5b6f80', { p: [0.4, 0.85, 0], low: '#3f5262' }).round(1.7, 2.1, 2.2, 0.2, RED, { p: [-2.75, 1.75, 0], low: RED_LOW }).box(0.1, 0.8, 1.7, '#8fd8f0', { p: [-3.6, 1.95, 0], low: '#4fa8c8' }).box(1, 0.75, 0.1, '#8fd8f0', { p: [-2.8, 1.95, 1.08], low: '#4fa8c8' }); for (const a of [-2.6, 0.3, 2]) k.cyl(0.6, 0.6, 2.5, INK, { centered: true, p: [a, 0.6, 0], r: [PI / 2, 0, 0], seg: 16 }).cyl(0.28, 0.28, 2.56, GOLD, { centered: true, p: [a, 0.6, 0], r: [PI / 2, 0, 0], seg: 12 }); }));
    const crate = new Kit().round(1, 0.95, 1, 0.06, WOOD, { low: '#a06a38' }).box(1.06, 0.16, 1.06, WOOD_LOW, { p: [0, 0.3, 0], centered: true }).box(1.06, 0.16, 1.06, WOOD_LOW, { p: [0, -0.3, 0], centered: true }).geometry();
    this.crates = this.pieces.map((_, n) => { const m = this.add(new THREE.Mesh(crate, paint)); m.castShadow = true; m.userData = { from: [2.4 + (n % 4) * 1.08, 0.48 + (n > 3 ? 0 : 0.96), -5], to: [-1.05 + (n % 4) * 1.02, 1.68 + (n > 3 ? 0.96 : 0), 0] }; return m; }); // the top crates of the pile go first
  }
  pose(t) {
    const o = smooth(0.1, 1, this.open), roll = -o * o * 14; this.truck.position.x = 3.9 + roll; this.truck.position.y = Math.abs(Math.sin(t * 14)) * 0.06 * (o > 0 && o < 1 ? 1 : 0); this.truck.visible = o < 1; let hook = null;
    this.crates.forEach((m, i) => {
      const u = this.pieces[i].on, { from, to } = m.userData, goal = [3.9 + to[0] + roll, to[1], -11.5], up = smooth(0, 0.3, u) * (1 - smooth(0.75, 1, u)), go = smooth(0.22, 0.8, u);
      m.position.set(lerp(from[0], goal[0], go), lerp(from[1], goal[1], go) + up * 3.4, lerp(from[2], goal[2], go)); m.rotation.y = Math.sin(u * PI) * 0.5; m.visible = o < 1; if (u > 0 && u < 1) hook = m;
    });
    const [x, z] = this.at, look = hook ? Math.atan2(hook.position.x - x, hook.position.z - z) : -1.1 + Math.sin(t * 0.4) * 0.08; this.arm.rotation.y += Math.atan2(Math.sin(look - this.arm.rotation.y), Math.cos(look - this.arm.rotation.y)) * 0.2; this.rope.visible = !!hook; if (hook) { this.rope.position.copy(hook.position); this.rope.position.y += 0.45; this.rope.scale.y = 8.3 - this.rope.position.y; }
  }
}
/** Sandbags come off a hot-air balloon. Every one lets it rise a little, and then it flies. */
export class Balloon extends Stop {
  kind = 'fly'; speed = 1; aim = 2.8;
  constructor(i) {
    super(i); this.at = [5.6, -10]; const g = (this.balloon = this.add(new THREE.Group(), 5.6, 0, -10));
    g.add(this.make((k) => {
      const c = [[RED, RED_LOW], [GOLD, GOLD_LOW], ['#22a7c4', '#11607a'], [WHITE, '#d8cdbd']]; for (let n = 0; n < 12; n++) k.add(new THREE.LatheGeometry([[0.6, 4.1], [1.3, 5], [2.35, 6.6], [2.6, 7.9], [2.1, 9.2], [1.05, 10], [0, 10.2]].map((p) => new THREE.Vector2(...p)), 2, n * 0.5236, 0.5236), c[n % 4][0], { low: c[n % 4][1] });
      for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) k.cyl(0.035, 0.035, 2.7, WOOD_LOW, { p: [a * 0.62, 1.5, b * 0.62], r: [b * 0.03, 0, a * 0.03], seg: 5 }); k.box(1.7, 1.25, 1.7, '#d9a05a', { p: [0, 0.25, 0], taper: 1.08, low: '#9a6630' }).round(2, 0.22, 2, 0.08, WOOD_LOW, { p: [0, 1.5, 0] }); k.add(new THREE.ConeGeometry(0.22, 0.6, 7), '#ffb53a', { p: [0, 3.6, 0], low: '#ff6a2b' });
    }, paintTwoSided)); const pilot = new THREE.Mesh(bunny(), paint); pilot.position.set(0, 0.85, 0.1); g.add(pilot);
    const bag = new Kit().ball(0.36, '#e8c98a', { s: [0.9, 1.15, 0.9], low: '#b08a4a', seg: 11, rows: 9 }).cyl(0.1, 0.2, 0.2, '#b08a4a', { p: [0, 0.36, 0], seg: 8 }).geometry(); this.bags = this.pieces.map((_, n) => { const m = this.add(new THREE.Mesh(bag, paint)); m.castShadow = true; const a = n * 0.7854 + 0.2; m.userData = { x: Math.sin(a) * 1.12, z: Math.cos(a) * 1.12, a }; return m; });
  }
  pose(t) { const n = total(this), [x, z] = this.at, o = this.open, y = n * 0.16 + o * o * 9 + Math.sin(t * 1.3) * 0.1 * Math.min(1, n / 4); this.balloon.position.set(x + Math.sin(t * 0.6) * 0.1 * (n / 8), y, z - o * 2); this.balloon.rotation.z = Math.sin(t * 0.9) * 0.02 * (n / 4); this.bags.forEach((m, i) => { const u = this.pieces[i].on, f = smooth(0, 0.6, u), { x: a, z: b } = m.userData; m.position.set(x + a * (1 + f * 0.95), lerp(y + 0.95, 0.38, f * f), z + b * (1 + f * 0.95)); m.rotation.z = f * 0.5; }); }
}
/** The weight goes up along the pole, step by step, until it rings the bell. */
export class Bell extends Stop {
  speed = 0.8; aim = 2.8;
  constructor(i) {
    super(i); this.at = [5.4, -9.5]; const colors = ['#63b52f', '#8fcf4a', '#c3dc3f', '#ffd23a', '#ffb52a', '#ff8a3a', '#f0602a', RED];
    this.add(this.make((k) => { k.round(3.4, 0.6, 2.4, 0.15, WOOD, { p: [0, 0.3, 0], low: WOOD_LOW }).box(1.7, 8.6, 0.4, '#fff4d8', { p: [0, 0.6, 0], low: '#f0d8a8' }); colors.forEach((c, n) => k.box(1.3, 0.8, 0.12, c, { p: [0, 1 + n * 0.97, 0.18], low: c })); for (const s of [-1, 1]) k.box(0.22, 8.8, 0.6, RED, { p: [s * 0.95, 0.5, 0], low: RED_LOW }); k.box(2.6, 0.35, 0.7, RED, { p: [0, 9.2, 0], low: RED_LOW }).cyl(0.75, 0.9, 0.35, '#5b6f80', { p: [0, 0.6, 1.3], seg: 16, low: '#3f5262' }); }), 5.4, 0, -9.5);
    this.puck = this.add(this.make((k) => k.cyl(0.5, 0.5, 0.35, '#3f5262', { centered: true, r: [PI / 2, 0, 0], seg: 18, low: '#27323f' }).cyl(0.26, 0.26, 0.4, GOLD, { centered: true, r: [PI / 2, 0, 0], seg: 14 })), 5.4, 1, -9.15);
    this.bell = this.add(this.make((k) => k.add(new THREE.LatheGeometry([[1.25, -1.5], [1.1, -1.25], [0.75, -0.8], [0.62, -0.25], [0.3, 0.05], [0, 0.1]].map((p) => new THREE.Vector2(...p)), 20), GOLD, { low: '#c98a1c' }).ball(0.26, GOLD_LOW, { p: [0, -1.55, 0], seg: 10, rows: 8 }), paintTwoSided), 5.4, 11.2, -9.5); this.mallet = this.add(new THREE.Group(), 2.7, 0.4, -8.3); this.mallet.add(this.make((k) => k.cyl(0.09, 0.09, 2.6, WOOD, { seg: 7, low: WOOD_LOW }).cyl(0.45, 0.45, 1.1, '#9a5fd0', { centered: true, p: [0, 2.7, 0], r: [0, 0, PI / 2], seg: 14, low: '#5f3596' })));
  }
  pose(t) { const now = this.pieces.find((p) => p.on > 0 && p.on < 1), n = this.pieces.reduce((a, p) => a + smooth(0.3, 0.9, p.on), 0); this.puck.position.y = 1 + n * 1.02 + (now ? Math.sin(smooth(0.3, 1, now.on) * PI) * 0.5 : 0); const u = now ? now.on : 0; this.mallet.rotation.z = -Math.sin(smooth(0, 0.35, u) * PI) * 1.1 - 0.1; const o = this.open; this.bell.rotation.z = Math.sin(t * 12) * 0.35 * smooth(0, 0.1, o) * (1 - smooth(0.6, 1, o) * 0.8); }
}

// ---- Story Island
/** Pages of a huge book turn over. */
export class BigBook extends Stop {
  speed = 0.9; aim = 2.6;
  constructor(i) {
    super(i); const g = this.add(new THREE.Group(), 5.6, 1.5, -10); g.rotation.x = 0.75; const W = 3.3, H = 4.4;
    g.add(this.make((k) => { for (const s of [-1, 1]) k.round(W + 0.35, 0.24, H + 0.4, 0.08, '#9a3f5f', { p: [s * (W / 2 + 0.12), -0.35, 0], low: '#6a2440' }).round(W, 0.5, H, 0.06, '#fff4d8', { p: [s * (W / 2 + 0.03), 0, 0], low: '#e0cc9a' }); k.cyl(0.2, 0.2, H + 0.4, '#6a2440', { centered: true, p: [0, -0.3, 0], r: [PI / 2, 0, 0], seg: 10 }); }));
    this.add(this.make((k) => { for (const s of [-1, 1]) k.cyl(0.2, 0.26, 2.6, WOOD, { p: [s * 2.4, -0.2, -1.1], seg: 8, low: WOOD_LOW }).cyl(0.17, 0.2, 1, WOOD, { p: [s * 2.4, -0.2, 1.1], seg: 8, low: WOOD_LOW }); }), 5.6, 0, -10);
    const P = [['#8fd8f0', '#f0602a'], ['#c3e88a', RED], ['#ffd9a0', '#9a5fd0'], ['#ffc4dc', '#22a7c4'], ['#cfe0ff', '#63b52f'], ['#ffe08a', '#2f6fd0'], ['#d8c4f4', '#ff8a3a'], ['#a8e8dc', RED]];
    this.pages = this.pieces.map((_, n) => { const p = new THREE.Group(); p.add(this.make((k) => { k.box(W - 0.15, 0.025, H - 0.2, '#fffaf0', { p: [W / 2, 0, 0], low: '#fffaf0' }); const [a, b] = P[n]; for (const s of [-1, 1]) { k.box(W - 0.7, 0.02, 2.1, a, { p: [W / 2, s * 0.02, -0.75], centered: true, low: a }).cyl(0.55 + (n % 3) * 0.12, 0.55 + (n % 3) * 0.12, 0.03, b, { p: [W / 2 - 0.4 + (n % 2) * 0.8, s * 0.035, -0.75], centered: true, seg: n % 2 ? 4 : 20, low: b }); for (let q = 0; q < 4; q++) k.box(W - 0.9 - (q === 3 ? 1 : 0), 0.02, 0.1, '#b08a5a', { p: [W / 2 - (q === 3 ? 0.5 : 0), s * 0.02, 0.72 + q * 0.33], centered: true, low: '#b08a5a' }); } })); g.add(p); return p; });
  }
  pose(t) { this.pages.forEach((p, i) => { const u = smooth(0, 1, this.pieces[i].on), gap = 0.27 + (u < 0.5 ? (8 - i) * 0.018 : i * 0.018); p.position.y = gap; p.rotation.z = u * PI + (u === 0 && i === this.pieces.findIndex((q) => !q.on) ? Math.max(0, Math.sin(t * 1.6)) * 0.1 : 0); }); }
}
/** A castle from a fairy tale: walls, towers, roofs and a flag. */
export class Castle extends Stop {
  speed = 0.85; aim = 3;
  constructor(i) {
    super(i); const x = 6, z = -11.5, S = '#f4d9e8', L = '#c08fb8', B = '#7a5fc0', BL = '#4a3590', g = this.add(new THREE.Group(), x, 0, z), wall = (k, r, h, p) => { k.cyl(r, r * 1.05, h, S, { p, seg: 14, low: L }); for (let n = 0; n < 8; n++) { const a = n * 0.7854; k.box(0.32, 0.4, 0.32, S, { p: [p[0] + Math.sin(a) * r * 0.88, p[1] + h - 0.02, p[2] + Math.cos(a) * r * 0.88], low: L }); } k.round(0.5, 0.8, 0.12, 0.05, '#5b3a6a', { p: [p[0], p[1] + h * 0.62, p[2] + r * 0.98], low: '#3a2450' }); }, roof = (k, r, h, p) => k.add(new THREE.ConeGeometry(r, h, 14), B, { p: [p[0], p[1] + h / 2, p[2]], low: BL }).ball(0.16, GOLD, { p: [p[0], p[1] + h, p[2]], seg: 9, rows: 7 });
    const parts = [(k) => k.box(5, 2.6, 2.4, S, { low: L }), (k) => { k.round(1.7, 2.2, 0.3, 0.1, WOOD, { p: [0, 1, 1.25], low: WOOD_LOW }).cyl(0.85, 0.85, 0.3, WOOD, { centered: true, p: [0, 2, 1.25], r: [PI / 2, 0, 0], seg: 18, low: WOOD_LOW }).ball(0.12, GOLD, { p: [0.45, 1.1, 1.48] }); }, (k) => wall(k, 1.1, 4.4, [-2.7, 0, 0.4]), (k) => wall(k, 1.1, 4.4, [2.7, 0, 0.4]), (k) => wall(k, 1.35, 3.8, [0, 2.6, -0.3]), (k) => roof(k, 1.4, 2.2, [-2.7, 4.5, 0.4]), (k) => roof(k, 1.4, 2.2, [2.7, 4.5, 0.4]), (k) => { roof(k, 1.65, 2.6, [0, 6.5, -0.3]); k.cyl(0.05, 0.05, 1.5, WOOD_LOW, { p: [0, 9, -0.3], seg: 6 }).box(1.1, 0.6, 0.06, RED, { p: [0.58, 9.85, -0.3], low: RED_LOW }); }];
    this.parts = parts.map((fn) => { const m = this.make(fn); g.add(m); return m; });
  }
  pose() { this.parts.forEach((m, i) => { const u = this.pieces[i].on, d = 1 - smooth(0, 0.85, u), land = bump(u, 0.8); m.visible = u > 0; m.position.y = d * d * 9; m.scale.set(1 + land * 0.05, 1 - land * 0.08, 1 + land * 0.05); }); }
}
/** The curtain of a puppet theatre opens. */
export class Theatre extends Stop {
  speed = 0.8; aim = 2.7;
  constructor(i) {
    super(i); const x = 5.6, z = -10, g = this.add(new THREE.Group(), x, 0, z); g.rotation.y = -0.25;
    g.add(this.make((k) => { k.box(6, 2, 2, '#2f6fd0', { low: '#1a4590' }).box(6, 3.6, 0.2, '#8fd8f0', { p: [0, 2, -0.8], low: '#c8f0d8' }).ball(0.55, '#ffd84a', { p: [1.9, 4.8, -0.68], s: [1, 1, 0.2], low: GOLD_LOW }); for (const s of [-1, 1]) k.box(0.5, 4, 2, RED, { p: [s * 2.9, 1.9, 0], low: RED_LOW }).ball(0.4, GOLD, { p: [s * 2.9, 6.9, 0], low: GOLD_LOW }); k.box(6.5, 0.95, 2.1, RED, { p: [0, 5.6, 0], low: RED_LOW }); for (let n = 0; n < 7; n++) k.ball(0.46, GOLD, { p: [-2.76 + n * 0.92, 5.6, 1], s: [1, 0.75, 0.25], low: GOLD_LOW, seg: 12, rows: 8 }); for (const s of [-1, 0, 1]) k.add(new THREE.CylinderGeometry(0.4, 0.4, 0.1, 5).rotateX(PI / 2), GOLD, { p: [s * 1.9, 1, 1.05] }); }));
    const cloth = () => { const k = new Kit(); for (let n = 0; n < 6; n++) k.cyl(0.24, 0.27, 3.6, n % 2 ? '#d92f50' : '#f2506e', { p: [0.22 + n * 0.44, 0, 0], seg: 8, low: RED_LOW }); return k.geometry(); }, geo = cloth(); this.cloths = [-1, 1].map((s) => { const m = new THREE.Mesh(geo, paintTwoSided); m.castShadow = true; m.position.set(s * 2.66, 2, 0.75); m.rotation.y = s < 0 ? 0 : PI; g.add(m); return m; });
    this.puppets = [[(k) => { k.ball(0.55, '#63b52f', { p: [0, 0.4, 0], low: '#34701a' }).ball(0.5, '#7dcf4a', { p: [0, 1.15, 0.1], low: '#34701a' }).ball(0.3, '#c3e88a', { p: [0, 1.02, 0.5], s: [1.1, 0.7, 0.8] }); eyes(k, 1.36, 0.45, 0.08, 0.2); for (const s of [-1, 1]) k.add(new THREE.ConeGeometry(0.12, 0.35, 6), GOLD, { p: [s * 0.25, 1.75, 0], r: [0, 0, -s * 0.2] }); }, -1.1], [(k) => { k.add(new THREE.ConeGeometry(0.62, 1.2, 12), '#ff8fb8', { p: [0, 0.5, 0], low: '#d95a8c' }).ball(0.42, '#f3bf92', { p: [0, 1.3, 0], low: '#d99763' }).ball(0.45, '#6d4024', { p: [0, 1.42, -0.1], low: '#432411' }).add(new THREE.CylinderGeometry(0.32, 0.26, 0.28, 8, 1, true), GOLD, { p: [0, 1.9, 0] }); eyes(k, 1.34, 0.36, 0.06, 0.15); }, 1]].map(([fn, a]) => { const m = this.make(fn, paintTwoSided); m.position.set(a, 2, 0); g.add(m); return m; });
  }
  pose(t) { const n = total(this) / PIECES; this.cloths.forEach((m) => { m.scale.x = 1 - n * 0.82; m.rotation.z = 0; }); this.puppets.forEach((m, i) => { m.position.y = 1.95 + Math.abs(Math.sin(t * 2.6 + i * 1.7)) * (0.12 + this.open * 0.55); m.rotation.z = Math.sin(t * 2.2 + i * 2) * 0.1; }); }
}
/** Animals come and sit around the fire, to listen. */
export class Campfire extends Stop {
  speed = 1.4; aim = 1.2;
  constructor(i) {
    super(i); const x = (this.x = 1.4), z = (this.z = -9); this.add(this.make((k) => { for (let n = 0; n < 9; n++) { const a = n * 0.698; k.add(new THREE.IcosahedronGeometry(0.42, 0), '#b8a8b0', { p: [Math.sin(a) * 1.35, 0.15, Math.cos(a) * 1.35], flat: true, low: '#7a6a78' }); } for (let n = 0; n < 5; n++) k.cyl(0.14, 0.17, 1.7, WOOD, { p: [Math.sin(n * 1.257) * 0.75, 0, Math.cos(n * 1.257) * 0.75], r: [-Math.cos(n * 1.257) * 0.75, 0, Math.sin(n * 1.257) * 0.75], seg: 7, low: WOOD_LOW }); }), x, 0, z);
    const f = (c, low, s) => new Kit().add(new THREE.LatheGeometry([[0, 0], [0.55, 0.3], [0.68, 0.8], [0.4, 1.5], [0, 2.5]].map((p) => new THREE.Vector2(p[0] * s, p[1] * s)), 9), c, { low }).geometry(); this.flames = [f('#ffd84a', '#ff6a2b', 1), f('#fff0a0', '#ffb53a', 0.6)].map((q) => this.add(new THREE.Mesh(q, glow), x, 0.25, z)); this.flames[1].position.z += 0.5;
    const kinds = [bunny(), bear(), animal('#f08a3a', '#b5501a', '#fff4e4', [1.5, 0.9, 0.27]), animal('#8f98a8', '#5a6272', '#dfe4ec', [1.2, 0.9, 0.28])];
    this.animals = this.pieces.map((_, n) => { const a = 0.75 + (n / 7) * 4.78, m = this.add(new THREE.Mesh(kinds[n % 4], paint)); m.castShadow = true; m.userData = { a, to: [x + Math.sin(a) * 3.4, 0, z + Math.cos(a) * 3.1] }; return m; });
  }
  pose(t) {
    this.flames.forEach((m, i) => { m.scale.set(1 + Math.sin(t * 7 + i) * 0.08, (0.75 + this.open * 0.35) * (1 + Math.sin(t * 9 + i * 2) * 0.12), 1); m.rotation.y = t * 1.5; });
    this.animals.forEach((m, i) => { const u = this.pieces[i].on, { to, a } = m.userData, from = [to[0] + Math.sin(a) * 13, 0, to[2] + Math.cos(a) * 6 - 4], e = smooth(0, 1, u); m.visible = u > 0; arc(m, from, to, e, 0); m.position.y = u < 1 ? Math.abs(Math.sin(u * PI * 5)) * 0.8 : Math.abs(Math.sin(t * 4 + i)) * 0.25 * this.open; m.rotation.y = a + PI + (1 - e) * 0.2; m.rotation.z = u >= 1 ? Math.sin(t * 1.3 + i) * 0.05 : 0; });
  }
}

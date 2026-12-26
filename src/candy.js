// The places on Candy Island: jellies, a cake, a ball machine, a chocolate bridge, a gingerbread house and a merry-go-round.
import * as THREE from 'three';
import { Kit, glow, paint, paintTwoSided } from './kit.js';
import { ACROSS, PIECES, Stop, WATER, eyes } from './stop.js';
import { lerp, makeRng, smooth } from './util.js';
import { Build } from './wonders.js';

const INK = '#3a2115', WHITE = '#ffffff', CREAM = '#fff4e6', CREAM_LOW = '#f0cfc0', GOLD = '#ffd15a', GOLD_LOW = '#e0922a', CHOC = '#8a5236', CHOC_LOW = '#5a3020', BISCUIT = '#d99a56', BISCUIT_LOW = '#a86a34', PI = Math.PI, MOUTH = [0, 2.1, -1.3];
const SWEETS = [['#f2385a', '#a5173a'], ['#2fb0e0', '#1a6fa0'], ['#ffc62e', '#e0851a'], ['#7bcf3a', '#3f8a24'], ['#a86fe0', '#6a3fa8'], ['#ff8a3a', '#c9541a'], ['#ff8fc8', '#d9559a'], ['#3fd0b8', '#1a8a80']];
const arc = (m, from, to, u, high) => m.position.set(lerp(from[0], to[0], u), lerp(from[1], to[1], u) + Math.sin(u * PI) * high, lerp(from[2], to[2], u));
const bump = (u, a = 0.8) => Math.sin(smooth(a, 1, u) * PI);
/** A stick with red and white stripes. */
const cane = (k, x, z, h, r = 0.26, c = '#f2385a') => { const n = Math.round(h / 0.45); for (let q = 0; q < n; q++) k.cyl(r, r, h / n, q % 2 ? c : WHITE, { p: [x, (q * h) / n, z], seg: 10, low: q % 2 ? c : '#f0e0e4' }); };

/** Wobbly jellies fill the path. The dragon may eat them all. */
export class Jellies extends Stop {
  kind = 'eat'; speed = 0.75;
  constructor(i) {
    super(i); const jelly = new THREE.MeshPhongMaterial({ vertexColors: true, transparent: true, opacity: 0.93, shininess: 90, specular: '#ffffff' });
    const geo = SWEETS.map(([c, low]) => { const k = new Kit(); k.add(new THREE.LatheGeometry([[0, 0], [1.08, 0], [1.12, 0.25], [0.86, 0.85], [0.78, 1.5], [0.55, 1.72], [0, 1.75]].map((p) => new THREE.Vector2(...p)), 9), c, { low }); eyes(k, 0.98, 0.88, 0.1, 0.27); k.add(new THREE.TorusGeometry(0.16, 0.04, 5, 10, PI), INK, { p: [0, 0.68, 1], r: [0, 0, PI], low: INK }).ball(0.3, WHITE, { p: [0, 1.85, 0], s: [1.2, 0.7, 1.2], low: '#f0e0e4', seg: 10, rows: 7 }).ball(0.17, '#f2385a', { p: [0, 2.12, 0], low: '#a5173a', seg: 9, rows: 7 }); return k.geometry(); });
    this.jellies = ACROSS.map((p, n) => { const m = this.add(new THREE.Mesh(geo[n], jelly), ...p); m.castShadow = true; return m; });
  }
  pose(t) { this.jellies.forEach((m, i) => { const u = this.pieces[i].on, w = Math.sin(t * 4 + i * 1.6) * 0.07 * (1 - u), s = 1 - smooth(0.1, 0.95, u) * 0.8; m.visible = u < 1; arc(m, ACROSS[i], MOUTH, smooth(0, 1, u), 2); m.scale.set(s * (1 - w), s * (1 + w), s * (1 - w)); m.rotation.set(u * 2, 0, w * 0.6); }); }
}
/** Eight candles on a cake as high as a house. The dragon lights them. */
export class Cake extends Stop {
  kind = 'fire'; speed = 0.9; aim = 3;
  constructor(i) {
    super(i); const x = 6, z = -10.8; this.cake = this.add(new THREE.Group(), x, 0, z);
    this.cake.add(this.make((k) => {
      k.cyl(3.5, 3.3, 0.25, WHITE, { seg: 32, low: '#d5dbe6' }); [[2.9, 1.7, 0.25, '#ff9fc4', '#e06a9a'], [2.1, 1.5, 1.95, CREAM, CREAM_LOW], [1.3, 1.3, 3.45, '#9fdcf0', '#5fb0d0']].forEach(([r, h, y, c, low], n) => {
        k.cyl(r, r, h, c, { p: [0, y, 0], seg: 30, low }); const m = 9 - n * 2, ice = n === 1 ? '#ff9fc4' : WHITE; k.cyl(r + 0.08, r + 0.08, 0.22, ice, { p: [0, y + h - 0.12, 0], seg: 30, low: ice }); for (let q = 0; q < m * 2; q++) { const a = (q * PI) / m; k.ball(0.24, ice, { p: [Math.cos(a) * r, y + h - 0.22, Math.sin(a) * r], s: [1, q % 2 ? 1.9 : 1.1, 1], low: ice, seg: 8, rows: 6 }).ball(0.13, SWEETS[q % 8][0], { p: [Math.cos(a + 0.2) * (r + 0.02), y + 0.4 + (q % 3) * 0.2, Math.sin(a + 0.2) * (r + 0.02)], low: SWEETS[q % 8][1], seg: 7, rows: 5 }); }
      }); k.ball(0.42, '#f2385a', { p: [0, 5.15, 0], low: '#a5173a', seg: 14, rows: 10 });
    }));
    // Four on the lowest layer, three on the middle one, one on top; all where the child can see them.
    this.at = [[-2.35, 1.95, 0.9], [-1.1, 1.95, 2.25], [0.75, 1.95, 2.38], [2.2, 1.95, 1.25], [-1.35, 3.45, 1], [0.05, 3.45, 1.7], [1.4, 3.45, 0.95], [-0.1, 4.75, 0.85]];
    const flame = new Kit().add(new THREE.LatheGeometry([[0, 0], [0.17, 0.14], [0.2, 0.3], [0.1, 0.55], [0, 0.8]].map((q) => new THREE.Vector2(...q)), 8), '#ffd84a', { low: '#ff7a2b' }).geometry();
    this.flames = this.at.map(([a, b, c], n) => { const m = this.make((k) => cane(k, 0, 0, 1, 0.13, SWEETS[n][0])); m.position.set(a, b, c); this.cake.add(m); const f = new THREE.Mesh(flame, glow); f.position.set(a, b + 1.02, c); this.cake.add(f); return f; });
    this.shot = this.add(new THREE.Mesh(new Kit().ball(0.34, '#ffd84a', { low: '#ff7a2b' }).geometry(), glow)); this.from = [x, z];
  }
  pose(t) {
    this.shot.visible = false; const [x, z] = this.from; this.flames.forEach((m, i) => { const u = this.pieces[i].on, [a, b, c] = this.at[i], hit = 0.6; if (u > 0 && u < hit) { const v = u / hit; this.shot.visible = true; arc(this.shot, MOUTH, [x + a, b + 1.2, z + c], v, 1.2); this.shot.scale.setScalar(0.6 + v * 0.5); } const s = smooth(hit, 1, u) * 1.25; m.visible = s > 0; m.scale.set(s, s * (1 + Math.sin(t * 9 + i * 2) * 0.13), s); });
    const o = Math.sin(this.open * PI), w = Math.sin(this.open * PI * 6) * o * 0.06; this.cake.scale.set(1 - w, 1 + w, 1 - w);
  }
}
/** A machine full of chewing gum balls. Every turn of the knob lets one roll out. */
export class Gumballs extends Stop {
  speed = 1.5; aim = 3;
  constructor(i) {
    super(i); const x = 6, z = -11.2; this.x = x; this.z = z;
    this.add(this.make((k) => { k.cyl(1.75, 2.15, 2.6, '#f2385a', { seg: 24, low: '#a5173a' }).cyl(2.3, 2.4, 0.35, GOLD, { seg: 24, low: GOLD_LOW }).cyl(1.95, 1.85, 0.4, GOLD, { p: [0, 2.5, 0], seg: 24, low: GOLD_LOW }).cyl(1.1, 1.6, 0.7, '#f2385a', { p: [0, 6.45, 0], seg: 24, low: '#a5173a' }).ball(0.42, GOLD, { p: [0, 7.35, 0], low: GOLD_LOW }).round(1.1, 0.9, 0.5, 0.12, GOLD, { p: [0, 0.75, 1.95], low: GOLD_LOW }).round(0.75, 0.6, 0.5, 0.1, CHOC_LOW, { p: [0, 0.75, 2.05], low: CHOC_LOW }); }), x, 0, z);
    this.knob = this.add(this.make((k) => k.cyl(0.55, 0.55, 0.3, GOLD, { centered: true, r: [PI / 2, 0, 0], seg: 20, low: GOLD_LOW }).round(0.95, 0.24, 0.24, 0.08, WHITE, { p: [0, 0, 0.22] })), x, 1.85, z + 1.98);
    const rng = makeRng(12); this.add(this.make((k) => { for (let n = 0; n < 46; n++) { const a = rng() * 6.28, h = rng() * 1.5, r = Math.sqrt(rng()) * Math.sqrt(Math.max(0.2, 3.1 - (h - 1.25) ** 2)); const [c, low] = SWEETS[n % 8]; k.ball(0.38, c, { p: [Math.cos(a) * r, 3.25 + h, Math.sin(a) * r], low, seg: 9, rows: 7 }); } }), x, 0, z);
    const glass = this.add(new THREE.Mesh(new Kit().ball(2.1, '#e8faff', { p: [0, 4.8, 0], low: '#bfe8f4', seg: 26, rows: 18 }).geometry(), new THREE.MeshPhongMaterial({ vertexColors: true, transparent: true, opacity: 0.28, shininess: 120, specular: '#ffffff', depthWrite: false })), x, 0, z); glass.renderOrder = 3;
    this.balls = SWEETS.map(([c, low], n) => { const m = this.add(this.make((k) => k.ball(0.55, c, { low, seg: 16, rows: 12 }).ball(0.13, WHITE, { p: [-0.2, 0.28, 0.38], low: WHITE, seg: 6, rows: 5 }))); m.userData.to = [1 + (n % 4) * 1.3, 0.55, -4 - Math.floor(n / 4) * 1.35]; return m; });
  }
  pose() {
    const now = this.pieces.find((p) => p.on > 0 && p.on < 1); this.knob.rotation.z = now ? -smooth(0, 0.35, now.on) * PI * 2 : 0; const o = this.open;
    this.balls.forEach((m, i) => { const u = this.pieces[i].on, to = m.userData.to, v = smooth(0.35, 1, u); m.visible = u > 0.3; arc(m, [this.x, 0.7, this.z + 2.3], to, v, 0); m.position.y = lerp(0.7, 0.55, v) + Math.abs(Math.sin(v * PI * 3)) * 0.7 * (1 - v) + Math.abs(Math.sin(o * PI * 3 + i)) * Math.sin(o * PI) * 1.5; m.position.x += o * 3.4 * (i % 4 < 2 ? 1 : 0.6); m.rotation.x = v * 9; });
  }
}
/** A drawbridge of chocolate. Every right answer lets it down a little more. */
export class Drawbridge extends Stop {
  speed = 0.8;
  constructor(i) {
    super(i); const [z0, len] = WATER, far = z0 - len; this.len = len;
    this.add(this.make((k) => { for (const s of [-1, 1]) { cane(k, s * 3.7, 0, 9, 0.55); k.ball(1.05, SWEETS[s < 0 ? 6 : 1][0], { p: [s * 3.7, 9.7, 0], low: SWEETS[s < 0 ? 6 : 1][1], seg: 18, rows: 12 }).cyl(1, 1.15, 0.7, CHOC, { p: [s * 3.7, -0.1, 0], seg: 12, low: CHOC_LOW }); } k.round(7.4, 0.7, 0.7, 0.2, '#ff9fc4', { p: [0, 8.4, 0], low: '#e06a9a' }); }), 0, 0, far - 0.7);
    this.deck = this.add(new THREE.Group(), 0, -0.1, far); this.deck.add(this.make((k) => { k.round(5.2, 0.24, len, 0.08, CHOC_LOW, { p: [0, 0, len / 2], low: CHOC_LOW }); for (let r = 0; r < 8; r++) for (let c = 0; c < 3; c++) for (const y of [-0.12, 0.1]) k.round(1.5, 0.28, len / 8 - 0.22, 0.1, y > 0 ? CHOC : '#a8683f', { p: [(c - 1) * 1.65, y, (r + 0.5) * (len / 8)], low: y > 0 ? '#70412b' : '#a8683f' }); for (const s of [-1, 1]) k.round(0.3, 0.4, len, 0.1, CREAM, { p: [s * 2.6, 0.12, len / 2], low: CREAM_LOW }); }));
    const link = new THREE.CylinderGeometry(0.09, 0.09, 1, 6).rotateX(PI / 2), gold = new THREE.MeshLambertMaterial({ color: GOLD }); this.ropes = [-1, 1].map((s) => { const m = this.add(new THREE.Mesh(link, gold)); m.userData.s = s; return m; }); this.far = far;
  }
  pose(t) {
    const down = this.pieces.reduce((n, p) => n + smooth(0, 0.75, p.on), 0) / PIECES, shake = this.pieces.reduce((n, p) => n + bump(p.on, 0.6), 0); const a = (1 - down) * 1.3 + shake * 0.03 + (down < 1 ? Math.sin(t * 1.3) * 0.006 : 0); this.deck.rotation.x = -a;
    this.ropes.forEach((m) => { const { s } = m.userData, l = this.len * 0.72, p = new THREE.Vector3(s * 3.5, 8.3, this.far - 0.5), q = new THREE.Vector3(s * 2.5, Math.sin(a) * l, this.far + Math.cos(a) * l); m.position.copy(p).lerp(q, 0.5); m.scale.z = p.distanceTo(q); m.lookAt(this.group.localToWorld(q)); });
  }
}
/** A house of gingerbread, in eight parts. */
export class Gingerbread extends Build {
  constructor(i) {
    super(i); const top = [0, 9, 0], front = [0, 1, 7], ice = { low: '#f0e0e4' };
    this.build(5.9, -11.2, [
      [(k) => k.round(6.2, 0.4, 5.4, 0.15, WHITE, { p: [0, 0.15, 0], low: '#d8e4f0' }).box(4.6, 3, 3.8, BISCUIT, { p: [0, 0.3, 0], low: BISCUIT_LOW }).add(new THREE.CylinderGeometry(0.01, 2.65, 2.1, 4, 1).rotateY(PI / 4), BISCUIT, { p: [0, 4.3, 0], s: [1.22, 1, 1.02], low: BISCUIT_LOW }), [0, -5, 0]],
      ...[-1, 1].map((s) => [(k) => { k.round(3.7, 0.32, 4.8, 0.12, CHOC, { p: [s * 1.36, 4.35, 0], r: [0, 0, -s * 0.72], low: CHOC_LOW }); for (let n = 0; n < 5; n++) k.ball(0.36, WHITE, { p: [s * 2.72, 3.2, (n - 2) * 1.05], s: [1, 0.8, 1.4], ...ice, seg: 9, rows: 7 }); }, top]),
      [(k) => k.round(1.25, 2, 0.24, 0.12, '#f2385a', { p: [0, 1.3, 1.95], low: '#a5173a' }).ball(0.12, GOLD, { p: [0.4, 1.25, 2.12] }).add(new THREE.TorusGeometry(0.72, 0.13, 7, 16, PI), WHITE, { p: [0, 2.1, 1.98], ...ice }), front],
      [(k) => { for (const s of [-1, 1]) k.round(1, 1, 0.2, 0.1, '#ffe58a', { p: [s * 1.5, 1.9, 1.93], low: '#ffc84a' }).round(1.15, 0.12, 0.26, 0.05, WHITE, { p: [s * 1.5, 1.9, 1.97] }).round(0.12, 1.15, 0.26, 0.05, WHITE, { p: [s * 1.5, 1.9, 1.97] }).round(1.3, 0.24, 0.4, 0.1, WHITE, { p: [s * 1.5, 1.32, 2.02], ...ice }); }, front],
      [(k) => { k.box(0.8, 1.7, 0.8, '#ff9fc4', { p: [1.35, 4.5, -0.6], low: '#e06a9a' }).round(1.05, 0.32, 1.05, 0.12, WHITE, { p: [1.35, 6.25, -0.6], ...ice }); }, top],
      [(k) => { for (const s of [-1, 1]) { cane(k, s * 2.35, 2.15, 3.1, 0.2); k.add(new THREE.TorusGeometry(0.36, 0.2, 8, 12, PI), '#f2385a', { p: [s * 2.35 - s * 0.36, 3.1, 2.15], low: '#c9203f' }); } }, [0, 8, 0]],
      [(k) => { for (let n = 0; n < 7; n++) { const [c, low] = SWEETS[n]; k.ball(0.34, c, { p: [0, 5.75 - Math.abs(n - 3) * 0.02, (n - 3) * 0.72], low, seg: 11, rows: 8 }); } for (const [x, z, n] of [[-2.6, 2.6, 4], [-1.5, 2.8, 2], [1.5, 2.8, 3], [2.6, 2.6, 0]]) k.ball(0.45, SWEETS[n][0], { p: [x, 0.5, z], low: SWEETS[n][1], seg: 11, rows: 8 }); }, top],
    ], 3);
  }
  after() { const o = Math.sin(this.open * PI), w = Math.sin(this.open * PI * 6) * o * 0.05; this.whole.scale.set(1 - w, 1 + w, 1 - w); this.whole.rotation.y = -0.3; }
}
/** A merry-go-round without horses. Every right answer brings one, and then it turns. */
export class Carousel extends Stop {
  speed = 1; aim = 3.4;
  constructor(i) {
    super(i); const x = 6.7, z = -12, R = 2.75; this.R = R; this.turn = 0;
    this.add(this.make((k) => { k.cyl(3.9, 4.1, 0.5, '#ff9fc4', { seg: 32, low: '#c9558a' }); for (let n = 0; n < 16; n++) { const a = n * 0.3927; k.ball(0.17, n % 2 ? GOLD : WHITE, { p: [Math.cos(a) * 4.02, 0.25, Math.sin(a) * 4.02], low: n % 2 ? GOLD_LOW : '#e0d0d8', seg: 8, rows: 6 }); } }), x, 0, z);
    this.ring = this.add(new THREE.Group(), x, 0.5, z); this.ring.add(this.make((k) => {
      k.cyl(0.85, 0.95, 5, CREAM, { seg: 16, low: CREAM_LOW }).cyl(3.7, 3.7, 0.1, CREAM, { seg: 32, low: CREAM }); for (let n = 0; n < 8; n++) k.ball(0.22, SWEETS[n][0], { p: [Math.cos(n * 0.785) * 0.92, 2.6 + (n % 2) * 0.8, Math.sin(n * 0.785) * 0.92], low: SWEETS[n][1], seg: 8, rows: 6 });
      for (let n = 0; n < 16; n++) { const c = n % 2 ? WHITE : '#f2385a', low = n % 2 ? '#e8d5da' : '#c9203f', a = n * 0.3927; k.add(new THREE.ConeGeometry(4.1, 2, 2, 1, true, a, 0.3927), c, { p: [0, 6, 0], low }).ball(0.36, c, { p: [Math.sin(a + 0.196) * 3.95, 4.95, Math.cos(a + 0.196) * 3.95], s: [1, 0.9, 1], low, seg: 8, rows: 6 }); } k.ball(0.45, GOLD, { p: [0, 7.2, 0], low: GOLD_LOW });
    }, paintTwoSided));
    this.horses = SWEETS.map(([c, low], n) => {
      const g = new THREE.Group(), a = n * 0.785; g.position.set(Math.cos(a) * R, 0, Math.sin(a) * R); g.rotation.y = -a; this.ring.add(g); const pole = this.make((k) => k.cyl(0.07, 0.07, 4.6, GOLD, { seg: 7, low: GOLD_LOW })); g.add(pole);
      const m = this.make((k) => { k.ball(0.5, WHITE, { p: [0, 0, 0], s: [0.8, 0.85, 1.35], low: '#d8d0e0', seg: 13, rows: 9 }).ball(0.28, WHITE, { p: [0, 0.55, 0.62], s: [0.8, 1.6, 0.9], r: [0.5, 0, 0], low: '#d8d0e0', seg: 10, rows: 8 }).ball(0.27, WHITE, { p: [0, 0.98, 0.98], s: [0.75, 0.8, 1.35], r: [0.35, 0, 0], low: '#d8d0e0', seg: 10, rows: 8 }); for (let q = 0; q < 4; q++) k.ball(0.17, c, { p: [0, 1.22 - q * 0.24, 0.7 - q * 0.13], low, seg: 7, rows: 5 }); k.ball(0.22, c, { p: [0, 0.05, -0.75], s: [0.7, 1.6, 0.8], r: [-0.5, 0, 0], low, seg: 8, rows: 6 }).round(0.85, 0.2, 0.7, 0.08, c, { p: [0, 0.4, 0], low }); for (const s of [-1, 1]) { k.ball(0.06, INK, { p: [s * 0.18, 1.08, 1.05], low: INK, seg: 6, rows: 5 }).add(new THREE.ConeGeometry(0.08, 0.2, 5), WHITE, { p: [s * 0.12, 1.28, 0.85] }); for (const e of [-1, 1]) k.cyl(0.1, 0.09, 0.62, WHITE, { p: [s * 0.24, -0.85, e * 0.42], r: [e * -0.45 * (s === e ? 1 : 0.2), 0, 0], low, seg: 7 }); } });
      g.add(m); return { pole, m };
    });
  }
  pose(t, dt = 0) { this.turn += dt * (0.12 + this.open * 0.75); this.ring.rotation.y = -this.turn; this.horses.forEach(({ pole, m }, i) => { const u = this.pieces[i].on, e = smooth(0, 0.8, u); pole.visible = m.visible = u > 0; pole.scale.y = Math.max(0.01, e); m.position.y = lerp(6, 1.7, e) + Math.sin(this.turn * 4 + i * PI / 2) * 0.35 * this.open; m.scale.setScalar(0.4 + 0.6 * e + bump(u) * 0.2); }); }
}

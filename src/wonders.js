// The places that belong to one island only: fire and stone on Volcano Island, snow on Snow Island, the night sky on Star Island.
import * as THREE from 'three';
import { star } from './clothes.js';
import { Kit, glow, paint } from './kit.js';
import { ACROSS, BESIDE, BOW, PIECES, Stop, WATER, eyes } from './stop.js';
import { clamp, lerp, makeRng, smooth } from './util.js';

const INK = '#3a2115', GOLD = '#ffd15a', MOUTH = [0, 2.1, -1.3];
/** From one point to another in an arc. */
const arc = (m, from, to, u, high) => m.position.set(lerp(from[0], to[0], u), lerp(from[1], to[1], u) + Math.sin(u * Math.PI) * high, lerp(from[2], to[2], u));
const bump = (u, a = 0.8) => Math.sin(smooth(a, 1, u) * Math.PI);
const dimmed = () => new THREE.MeshLambertMaterial({ vertexColors: true, color: '#8a86a8' });

// ---- Volcano Island

/** Hot springs spout across the path. A round stone plugs each one. */
export class Geysers extends Stop {
  speed = 0.9;
  constructor(i) {
    super(i); const mound = new Kit().cyl(0.5, 1.05, 0.55, '#d98a5c', { low: '#8a4632', seg: 11 }).cyl(0.4, 0.4, 0.04, '#5a2a2a', { p: [0, 0.54, 0], seg: 11, low: '#5a2a2a' }).geometry(), drop = new Kit().ball(0.42, '#ffffff', { low: '#9fdcf0', seg: 10, rows: 8 }).geometry(), cork = new Kit().add(new THREE.IcosahedronGeometry(0.62, 1), '#a8867a', { flat: true, low: '#6a4a4a' }).geometry();
    this.vents = ACROSS.map(([x, , z]) => { const g = this.add(new THREE.Group(), x, 0, z), m = new THREE.Mesh(mound, paint); m.castShadow = true; g.add(m); const drops = Array.from({ length: 6 }, () => { const d = new THREE.Mesh(drop, paint); g.add(d); return d; }), c = new THREE.Mesh(cork, paint); c.castShadow = true; g.add(c); return { g, drops, c }; });
  }
  pose(t) {
    this.vents.forEach(({ g, drops, c }, i) => {
      const u = this.pieces[i].on, off = smooth(0.6, 0.8, u); g.position.y = -1.7 * smooth(0.2, 1, this.open); g.visible = this.open < 1;
      drops.forEach((d, k) => { const v = (t * 0.9 + k / 6 + i * 0.37) % 1, high = 2.6 + Math.sin(t * 2 + i * 1.7) * 0.5; d.visible = off < 1; d.position.set(Math.sin(k * 2.1 + i) * v * 0.6, 0.5 + Math.sin(v * 2.2) * high, Math.cos(k * 2.1 + i) * v * 0.6); d.scale.setScalar((1 - off) * (0.5 + v * 0.9) * (1 - smooth(0.85, 1, v))); });
      const fall = smooth(0, 0.7, u); c.visible = u > 0; c.position.set(0, 0.75 + (1 - fall) * (1 - fall) * 9 + bump(u, 0.65) * 0.25, 0); c.rotation.set(u * 3, u * 2, 0);
    });
  }
}
/** Lava turtles come up, and their backs become stepping stones. */
export class Turtles extends Stop {
  speed = 1;
  constructor(i) {
    super(i); const [z0, len] = WATER, k = new Kit();
    k.ball(1.32, '#7a4a52', { p: [0, -0.3, 0], s: [1, 0.36, 1.2], low: '#4a2a34', seg: 18, rows: 10 });
    for (const [x, z] of [[0, 0], [0.72, 0.5], [-0.72, 0.5], [0.72, -0.5], [-0.72, -0.5], [0, 1.02], [0, -1.02]]) k.cyl(0.3, 0.36, 0.1, '#ffb53a', { p: [x, 0.13 - (Math.abs(x) + Math.abs(z)) * 0.1, z], seg: 6, low: '#ff7a2b' });
    for (const [x, z] of [[1.15, 0.85], [-1.15, 0.85], [1.15, -0.85], [-1.15, -0.85]]) k.ball(0.36, '#d9805a', { p: [x, -0.5, z], s: [1.3, 0.5, 0.9], low: '#a8503a', seg: 9, rows: 6 });
    k.ball(0.5, '#d9805a', { p: [0, -0.12, 1.75], low: '#b4603f', seg: 14, rows: 10 }); eyes(k, 0.08, 2.12, 0.09, 0.2);
    const geo = k.geometry(); this.at = this.pieces.map((_, n) => [(n % 2 ? 1 : -1) * 1.38, z0 - (Math.floor(n / 2) + 0.5) * (len / 4)]);
    this.turtles = this.at.map(([x, z], n) => { const m = this.add(new THREE.Mesh(geo, paint), x, 0, z); m.castShadow = m.receiveShadow = true; m.rotation.y = n % 2 ? 0.12 : -0.12; return m; });
  }
  pose(t) { this.turtles.forEach((m, i) => { const u = this.pieces[i].on; m.visible = u > 0; m.position.y = -2.6 * (1 - smooth(0, 0.8, u)) + bump(u, 0.6) * 0.45 + Math.sin(t * 1.6 + i) * 0.05; m.rotation.x = (1 - smooth(0, 0.8, u)) * -0.6; }); }
}
/** A mine cart stands on rails across the path. Eight gems, and it rolls away. */
export class Cart extends Stop {
  speed = 0.9;
  constructor(i) {
    super(i); this.z = -8.5; const r = new Kit();
    for (let x = -7; x <= 7; x += 1.1) r.box(0.4, 0.1, 2.6, '#8a5a40', { p: [x, 0.08, 0], low: '#5a3428' }); for (const z of [-0.85, 0.85]) r.box(15.4, 0.14, 0.16, '#9fb0bd', { p: [0, 0.18, z], low: '#5b6f80' }); this.add(r.mesh(paint), 0, 0, this.z);
    this.cart = this.add(new THREE.Group(), 0, 0, this.z);
    this.cart.add(this.make((k) => { k.box(3.1, 1.6, 2.1, '#a8603f', { p: [0, 0.75, 0], taper: 1.22, low: '#6a3a2a' }).box(3.95, 0.24, 2.7, '#5b6f80', { p: [0, 2.2, 0], low: '#3f5262' }); for (const x of [-1.1, 0, 1.1]) k.box(0.2, 1.6, 0.12, '#5b6f80', { p: [x, 0.75, 1.17], r: [0.12, 0, 0] }); k.ball(0.2, GOLD, { p: [0, 1.6, 1.32], seg: 10, rows: 7 }); }));
    const wheel = new Kit().cyl(0.52, 0.52, 0.24, '#5b6f80', { centered: true, r: [Math.PI / 2, 0, 0], seg: 16, low: '#3f5262' }).cyl(0.18, 0.18, 0.32, GOLD, { centered: true, r: [Math.PI / 2, 0, 0], seg: 10 }).box(0.8, 0.1, 0.27, '#9fb0bd', { centered: true }).geometry();
    this.wheels = [[-1, 0.95], [1, 0.95], [-1, -0.95], [1, -0.95]].map(([x, z]) => { const m = new THREE.Mesh(wheel, paint); m.position.set(x, 0.72, z); this.cart.add(m); return m; });
    const gem = (c, low) => new Kit().add(new THREE.OctahedronGeometry(0.56), c, { s: [1, 1.15, 1], flat: true, low }).ball(0.07, '#ffffff', { p: [-0.2, 0.25, 0.26], seg: 6, rows: 5, low: '#ffffff' }).geometry(), kinds = [gem('#ff5a7a', '#b81f40'), gem('#4fc3e8', '#1f7fa8'), gem('#8fdc5a', '#3f8a24'), gem('#ffd84a', '#e0922a')];
    this.from = this.pieces.map((_, n) => [4.6 + (n % 3) * 0.85, 0.55 + (n > 5 ? 0.7 : 0), -3.9 - Math.floor((n % 6) / 3) * 0.95]); this.to = this.pieces.map((_, n) => [(n % 4 - 1.5) * 0.8 + (n > 3 ? 0.2 : 0), 2.35 + (n > 3 ? 0.45 : 0), n > 3 ? -0.3 : 0.45]);
    this.gems = this.pieces.map((_, n) => { const m = this.add(new THREE.Mesh(kinds[n % 4], paint)); m.castShadow = true; return m; });
  }
  pose() {
    const o = this.open, x = o * o * 13, s = 1 - smooth(0.8, 1, o); this.cart.position.x = x; this.cart.scale.setScalar(Math.max(0.001, s)); this.cart.visible = s > 0; this.wheels.forEach((w) => { w.rotation.z = -x / 0.52; });
    this.gems.forEach((m, i) => { const u = smooth(0, 1, this.pieces[i].on), [a, b, c] = this.to[i]; arc(m, this.from[i], [a * s + x, b * s, c * s + this.z], u, 2.6); m.rotation.set(0, i + u * 7, 0.2 * (i % 2 ? 1 : -1)); m.scale.setScalar(Math.max(0.001, s)); m.visible = s > 0; });
  }
}

// ---- Snow Island

/** Something that is put together from eight parts, beside the path. `parts` gives [geometry, from] for each. */
export class Build extends Stop {
  speed = 0.85;
  build(x, z, parts, aim) { this.aim = aim; this.whole = this.add(new THREE.Group(), x, 0, z); this.parts = parts.map(([fn, from, material]) => { const m = this.make(fn, material); m.userData.from = from; this.whole.add(m); return m; }); }
  pose(t) { this.parts.forEach((m, i) => { const u = this.pieces[i].on, d = (1 - u) ** 2, [x, y, z] = m.userData.from; m.visible = u > 0; m.position.set(x * d, y * d + bump(u) * 0.12, z * d); m.rotation.y = d * 2; }); this.after?.(t); }
}
export class Snowman extends Build {
  constructor(i) {
    super(i); const S = '#ffffff', L = '#c3d9ec', top = [0, 8, 0], front = [0, 1, 6];
    this.build(5.3, -10, [
      [(k) => k.ball(1.75, S, { p: [0, 1.45, 0], s: [1.05, 0.92, 1], low: L, seg: 24, rows: 16 }), [-7, 0, 0]], [(k) => k.ball(1.28, S, { p: [0, 3.65, 0], low: L, seg: 22, rows: 14 }), top], [(k) => k.ball(0.95, S, { p: [0, 5.4, 0], low: L, seg: 20, rows: 14 }), top],
      [(k) => { for (const s of [-1, 1]) k.ball(0.13, INK, { p: [s * 0.32, 5.62, 0.84], low: INK, seg: 8, rows: 6 }); for (let n = 0; n < 5; n++) { const a = (n - 2) * 0.3; k.ball(0.065, INK, { p: [Math.sin(a) * 0.55, 5.18 + Math.abs(a) * 0.18, 0.86 - Math.abs(a) * 0.12], low: INK, seg: 6, rows: 5 }); } for (const y of [3.2, 3.7, 4.2]) k.ball(0.12, INK, { p: [0, y, 1.28 - Math.abs(y - 3.7) * 0.22], low: INK, seg: 8, rows: 6 }); }, front],
      [(k) => k.add(new THREE.ConeGeometry(0.16, 0.85, 9), '#ff8a2a', { p: [0, 5.42, 1.28], r: [Math.PI / 2, 0, 0], low: '#d9601a' }), front],
      [(k) => { for (const s of [-1, 1]) { k.cyl(0.07, 0.11, 1.9, '#8a5a40', { p: [s * 1.05, 3.9, 0], r: [0, 0, -s * 0.95], seg: 6 }); for (const q of [-0.4, 0.4]) k.cyl(0.04, 0.06, 0.5, '#8a5a40', { p: [s * 2.35, 4.85, 0], r: [0, 0, -s * (0.95 + q)], seg: 5 }); } }, [6, 2, 0]],
      [(k) => k.add(new THREE.TorusGeometry(0.88, 0.22, 10, 26).rotateX(Math.PI / 2), '#f2385a', { p: [0, 4.62, 0], low: '#b81f40' }).round(0.42, 1.25, 0.2, 0.08, '#f2385a', { p: [0.5, 3.95, 1.12], r: [-0.1, 0, 0.12], low: '#b81f40' }), top],
      [(k) => k.cyl(1.15, 1.15, 0.13, '#3b3346', { p: [0, 6.1, 0], seg: 22, low: '#221c2b' }).cyl(0.72, 0.78, 1.15, '#3b3346', { p: [0, 6.15, 0], seg: 20, low: '#221c2b' }).cyl(0.8, 0.8, 0.26, '#1f93b2', { p: [0, 6.25, 0], seg: 20 }), top],
    ], 3);
  }
  after(t) { const o = Math.sin(this.open * Math.PI); this.whole.position.y = Math.abs(Math.sin(this.open * Math.PI * 3)) * 0.9 * o; this.whole.rotation.set(0, -0.45, Math.sin(t * 1.4) * 0.02 + Math.sin(this.open * 18) * 0.12 * o); }
}
/** A baby mammoth, frozen in. The dragon melts the ice piece by piece. */
export class Mammoth extends Stop {
  kind = 'fire'; speed = 0.95;
  constructor(i) {
    super(i); this.z = -9.5; const F = '#a8704a', L = '#6a4030';
    this.baby = this.add(new THREE.Group(), 0, 0, this.z);
    this.baby.add(this.make((k) => {
      k.ball(1.35, F, { p: [0, 1.75, -0.5], s: [1, 0.95, 1.15], low: L, seg: 20, rows: 14 }).ball(1.08, F, { p: [0, 2.45, 0.75], low: L, seg: 20, rows: 14 }).ball(0.62, '#c98a5a', { p: [0, 3.4, 0.55], s: [1.05, 0.65, 0.95], low: F, seg: 12, rows: 9 });
      for (const [x, z] of [[-0.7, 0.35], [0.7, 0.35], [-0.7, -1.3], [0.7, -1.3]]) k.cyl(0.42, 0.46, 1.1, F, { p: [x, 0, z], low: L, seg: 11 }).ball(0.12, '#ffe3c4', { p: [x, 0.12, z + 0.42], seg: 7, rows: 5 });
      for (const [y, z, r] of [[2.05, 1.75, 0.34], [1.65, 2, 0.3], [1.25, 2.1, 0.27], [0.95, 2.3, 0.24], [0.9, 2.6, 0.22]]) k.ball(r, F, { p: [0, y, z], low: L, seg: 10, rows: 8 });
      for (const s of [-1, 1]) k.ball(0.62, F, { p: [s * 1.12, 2.5, 0.45], s: [0.35, 1, 0.85], r: [0, 0, s * 0.25], low: L, seg: 12, rows: 9 }).add(new THREE.TorusGeometry(0.5, 0.1, 7, 12, 1.7), '#fff4d8', { p: [s * 0.52, 2.05, 1.55], r: [0, -Math.PI / 2 + s * 0.2, -1.9], low: '#e3cfa0' });
      eyes(k, 2.72, 1.68, 0.12, 0.36);
    }));
    this.ice = new THREE.MeshPhongMaterial({ vertexColors: true, transparent: true, opacity: 0.55, shininess: 110, specular: '#ffffff', depthWrite: false });
    const block = new Kit().round(2.15, 2.05, 2.35, 0.2, '#d9f1ff', { low: '#7fc0ea' }).geometry();
    // The top melts first.
    this.at = this.pieces.map((_, n) => [(n % 2 ? 1 : -1) * 1.06, n < 4 ? 3.1 : 1.05, this.z + 0.35 + (n % 4 < 2 ? 1.17 : -1.17)]);
    this.blocks = this.at.map((p) => this.add(new THREE.Mesh(block, this.ice), ...p)); this.puddle = this.add(this.make((k) => k.cyl(3, 3.1, 0.04, '#a9dcf4', { seg: 26, low: '#a9dcf4' })), 0, 0.06, this.z + 0.35); this.puddle.castShadow = false;
    this.shot = this.add(new THREE.Mesh(new Kit().ball(0.42, '#ffd84a', { low: '#ff7a2b' }).geometry(), glow));
  }
  pose(t) {
    this.shot.visible = false; let melted = 0;
    this.blocks.forEach((m, i) => {
      const u = this.pieces[i].on, hit = 0.5, v = u / hit; if (u > 0 && u < hit) { this.shot.visible = true; arc(this.shot, MOUTH, this.at[i], v, 0.8); this.shot.scale.setScalar(0.6 + v * 0.8); }
      const s = 1 - smooth(hit, 1, u); melted += 1 - s; m.visible = s > 0; m.scale.setScalar(Math.max(0.001, s)); m.position.y = this.at[i][1] - (1 - s) * 0.7;
    });
    const o = this.open, free = smooth(0.25, 1, o), hop = Math.abs(Math.sin(o * Math.PI * 4)) * (o < 1 ? 0.8 : 0); this.puddle.scale.setScalar(Math.max(0.001, (melted / PIECES) * (1 - free)));
    this.baby.position.set(free * 7.4 + (melted < PIECES ? Math.sin(t * 34) * 0.025 : 0), hop + Math.abs(Math.sin(t * 2)) * 0.06 * free, this.z - free * 1.5); this.baby.rotation.y = free * -0.7;
  }
}
/** Ice floes drift together, and every one brings a seal. */
export class Floes extends Stop {
  speed = 1.4;
  constructor(i) {
    super(i); const [z0, len] = WATER, rng = makeRng(15), n = 9;
    const floe = () => { const r = Array.from({ length: n }, () => 0.93 + rng() * 0.12), s = new THREE.Shape(); r.forEach((q, a) => s[a ? 'lineTo' : 'moveTo'](Math.cos((a / n) * 6.283) * 1.42 * q, Math.sin((a / n) * 6.283) * 1.88 * q)); s.closePath(); const g = new THREE.ExtrudeGeometry(s, { depth: 0.4, bevelEnabled: true, bevelSize: 0.08, bevelThickness: 0.08, bevelSegments: 2 }).rotateX(-Math.PI / 2).translate(0, -0.46, 0); return new Kit().add(g, '#ffffff', { low: '#8fcdee' }).geometry(); };
    const seal = new Kit(); seal.ball(0.6, '#8fa9c4', { p: [0, 0.4, 0], s: [0.9, 0.85, 1.5], low: '#5f7a9a', seg: 14, rows: 10 }).ball(0.48, '#8fa9c4', { p: [0, 1, 0.6], low: '#6f8aaa', seg: 14, rows: 10 }).ball(0.25, '#dfeaf5', { p: [0, 0.88, 0.98], s: [1.2, 0.75, 0.8], seg: 10, rows: 7 }).ball(0.08, INK, { p: [0, 0.98, 1.2], low: INK, seg: 7, rows: 5 }); eyes(seal, 1.14, 0.98, 0.08, 0.2); for (const s of [-1, 1]) seal.ball(0.3, '#6f8aaa', { p: [s * 0.62, 0.14, 0.35], s: [1.2, 0.25, 0.7], low: '#5f7a9a', seg: 8, rows: 6 }).ball(0.26, '#6f8aaa', { p: [s * 0.22, 0.25, -1], s: [0.8, 0.25, 1.2], low: '#5f7a9a', seg: 8, rows: 6 });
    const geo = seal.geometry(); this.at = this.pieces.map((_, q) => [(q % 2 ? 1 : -1) * 1.44, z0 - (Math.floor(q / 2) + 0.5) * (len / 4)]);
    this.floes = this.at.map(([, z]) => { const m = this.add(new THREE.Mesh(floe(), paint), 0, 0, z); m.receiveShadow = m.castShadow = true; const s = this.add(new THREE.Mesh(geo, paint)); s.castShadow = true; return [m, s]; });
  }
  pose(t) {
    this.floes.forEach(([m, s], i) => {
      const [x, z] = this.at[i], side = Math.sign(x), u = smooth(0, 1, this.pieces[i].on), far = x + side * (4.2 + (i % 3) * 1.3), wave = Math.sin(t * 1.3 + i * 1.9);
      m.position.set(lerp(far, x, u), lerp(-0.95, 0.02, u) + wave * 0.05, z); m.rotation.set(wave * 0.03 * (1 - u), (1 - u) * (i + 1), 0);
      // The seals ride along, then slide off and swim next to the bridge.
      const off = smooth(0.7, 1, this.pieces[i].on); s.position.set(lerp(m.position.x, side * 4.3, off), lerp(m.position.y + 0.02, -1.25 + Math.max(0, wave) * 0.35, off) + Math.sin(off * Math.PI) * 1.3, z); s.rotation.y = lerp(-side * 0.4, side * 0.5, off);
    });
  }
}
/** A big snowy tree. Every right answer hangs a light in it. */
export class Tree extends Stop {
  kind = 'fly'; speed = 1.1;
  constructor(i) {
    super(i); this.aim = 3.2; const x = 5.7, z = -10.5;
    this.tree = this.add(this.make((k) => { k.cyl(0.5, 0.65, 1.2, '#8a5a40', { low: '#5a3428', seg: 10 }); for (const [y, r, h] of [[0.9, 3, 3.1], [2.8, 2.35, 2.7], [4.5, 1.65, 2.4]]) k.add(new THREE.ConeGeometry(r, h, 16), '#3f9a6a', { p: [0, y + h / 2, 0], low: '#1f6048' }).add(new THREE.ConeGeometry(r * 0.62, h * 0.62, 16), '#ffffff', { p: [0, y + h * 0.7 + 0.03, 0], low: '#dcebf7' }); }), x, 0, z);
    this.star = this.add(new THREE.Mesh(new Kit().add(star(0.75, 0.2), '#ffe47a', { low: '#ffb53a' }).geometry(), glow), x, 7.2, z);
    const lamp = ([c, low]) => new Kit().ball(0.38, c, { low, seg: 14, rows: 10 }).cyl(0.12, 0.12, 0.14, GOLD, { p: [0, 0.34, 0], seg: 8 }).ball(0.09, '#ffffff', { p: [-0.14, 0.14, 0.28], low: '#ffffff', seg: 6, rows: 5 }).geometry(), kinds = [['#ff4a6e', '#dd1540'], ['#ffd23a', '#ffab1a'], ['#4fc3f0', '#1f8fd0'], ['#ff8fd0', '#d94aa0']].map(lamp);
    this.at = [[-2.1, 1.75, 1.75], [-0.6, 1.5, 2.65], [1.1, 1.6, 2.45], [-1.45, 3.45, 1.5], [0.05, 3.3, 2.1], [1.4, 3.5, 1.5], [-0.6, 5.1, 1.2], [0.65, 5.05, 1.15]].map(([a, b, c]) => [a + x, b, c + z]);
    this.lamps = this.pieces.map((_, n) => this.add(new THREE.Mesh(kinds[n % 4], glow)));
  }
  pose(t) {
    this.lamps.forEach((m, i) => { const u = this.pieces[i].on; m.visible = u > 0; arc(m, MOUTH, this.at[i], smooth(0, 0.85, u), 2.4); m.scale.setScalar((0.4 + 0.6 * smooth(0, 0.6, u)) * (1 + bump(u) * 0.4 + Math.max(0, Math.sin(t * 3 + i * 2)) * 0.14 * this.open)); });
    this.star.visible = this.open > 0; this.star.scale.setScalar(Math.max(0.001, smooth(0, 0.5, this.open) * (1 + Math.sin(smooth(0.3, 0.8, this.open) * Math.PI) * 0.5))); this.star.rotation.y = Math.sin(t) * 0.4;
  }
}
/** Ice crystals light up, and each one sends a ribbon of northern light into the sky. */
export class Aurora extends Stop {
  kind = 'fly'; speed = 1.6;
  constructor(i) {
    super(i); const HUES = [['#5fe8a0', '#2fc8c0'], ['#4fd8d8', '#2f8fe0'], ['#8f8ff0', '#5f5fd8'], ['#f08fd8', '#a05fd8']], rng = makeRng(17);
    this.off = dimmed(); this.crystals = BOW.map((p, n) => this.add(this.make((k) => { for (const [x, z, h, r, tilt] of [[0, 0, 2.1, 0.5, 0], [0.5, 0.2, 1.3, 0.34, -0.3], [-0.48, 0.1, 1.5, 0.36, 0.28]]) k.group({ p: [x, 0, z], r: [0, 0, tilt] }, () => k.cyl(r, r * 0.9, h, HUES[n % 4][0], { seg: 6, low: HUES[n % 4][1] }).add(new THREE.ConeGeometry(r, r * 1.5, 6), '#ffffff', { p: [0, h + r * 0.75, 0], low: HUES[n % 4][0] })); }, this.off), ...p));
    this.ribbons = this.pieces.map((_, n) => {
      const seg = 40, wide = 26, tall = 5 + rng() * 2.5, turn = rng() * 6, pos = [], col = [], idx = [], [a, b] = HUES[n % 4].map((c) => new THREE.Color(c));
      for (let s = 0; s <= seg; s++) for (let v = 0; v <= 3; v++) { const u = s / seg, c = a.clone().lerp(b, v / 3); pos.push((u - 0.5) * wide, (v / 3) * tall + Math.sin(u * 5 + turn) * 0.8, Math.sin(u * 8 + turn) * 2.2); col.push(c.r, c.g, c.b, Math.sin(u * Math.PI) * [0.05, 0.85, 0.45, 0][v]); if (s < seg && v < 3) { const q = s * 4 + v; idx.push(q, q + 4, q + 1, q + 1, q + 4, q + 5); } }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 4)); g.setIndex(idx);
      const m = this.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, side: THREE.DoubleSide, depthWrite: false })), (n % 2 ? 1 : -1) * (2 + n * 0.9), 0, -34 - n * 2); m.userData.y = 8.5 + (n % 4) * 1.9; return m;
    });
  }
  pose(t) {
    this.crystals.forEach((m, i) => { const u = this.pieces[i].on; m.material = u > 0 ? glow : this.off; m.scale.setScalar(1 + Math.sin(smooth(0, 0.4, u) * Math.PI) * 0.3); });
    this.ribbons.forEach((m, i) => { const u = smooth(0.1, 1, this.pieces[i].on); m.visible = u > 0; m.material.opacity = u * (0.85 + Math.sin(t * 1.1 + i) * 0.15); m.position.y = m.userData.y - (1 - u) * 7 + Math.sin(t * 0.5 + i) * 0.4; m.scale.set(0.3 + 0.7 * u, 0.4 + 0.6 * u, 1); m.rotation.y = Math.sin(t * 0.25 + i) * 0.1; });
  }
}

// ---- Star Island

/** Sleeping mushrooms that light up, bounce and sing. */
export class Mushrooms extends Stop {
  kind = 'fly'; speed = 0.8;
  constructor(i) {
    super(i); this.off = dimmed(); const HUES = [['#ff7aa8', '#e0407a'], ['#ffc84a', '#f08a2a'], ['#6fe0c8', '#2fa8b0'], ['#a88ff8', '#6f5fd8']];
    this.shrooms = BESIDE.map((p, n) => { const [c, low] = HUES[n % 4], m = this.make((k) => { k.cyl(0.42, 0.6, 1.5, '#fff0d8', { low: '#e8c8b0', seg: 14 }).add(new THREE.SphereGeometry(1.25, 20, 10, 0, 6.2832, 0, 1.65), c, { p: [0, 1.3, 0], s: [1, 0.85, 1], low }); for (const [a, u] of [[0.4, 0.75], [2, 0.6], [3.4, 0.85], [5, 0.7], [1.2, 1.2], [4.2, 1.25]]) k.ball(0.17, '#ffffff', { p: [Math.sin(a) * Math.sin(u) * 1.22, 1.3 + Math.cos(u) * 1.05, Math.cos(a) * Math.sin(u) * 1.22], low: '#ffffff', seg: 8, rows: 6 }); eyes(k, 0.95, 0.5, 0.075, 0.19); }, this.off); m.rotation.y = -Math.sign(p[0]) * 0.45; return this.add(m, ...p); });
  }
  pose(t) { this.shrooms.forEach((m, i) => { const u = this.pieces[i].on, lit = u > 0, beat = lit ? Math.abs(Math.sin(t * 3.2 + i * 0.8)) * smooth(0.6, 1, u) : 0, hop = Math.sin(smooth(0, 0.8, u) * Math.PI) * 1.5 + Math.abs(Math.sin(this.open * Math.PI * 3)) * (this.open < 1 ? 0.8 : 0); m.material = lit ? glow : this.off; m.position.y = hop; m.scale.set(1 + (1 - beat) * 0.06 * lit, 0.94 + beat * 0.12, 1 + (1 - beat) * 0.06 * lit); }); }
}
/** Comets that fell on the path. They shoot back into the sky. */
export class Comets extends Stop {
  kind = 'fly'; speed = 1.4;
  constructor(i) {
    super(i); const rock = new Kit().add(new THREE.IcosahedronGeometry(0.78, 1), '#ffb86a', { flat: true, low: '#c0508a' }); eyes(rock, 0.12, 0.68, 0.1, 0.25);
    const geo = rock.geometry(), tail = new Kit().add(new THREE.ConeGeometry(0.62, 3, 12, 1, true), '#fff0a0', { p: [0, 1.75, -0.1], low: '#ff8a5a' }).add(new THREE.ConeGeometry(0.36, 2.1, 10, 1, true), '#ffffff', { p: [0, 1.4, 0], low: '#ffe08a' }).geometry(), pit = new Kit().add(new THREE.TorusGeometry(1, 0.28, 7, 18).rotateX(Math.PI / 2), '#c98a9a', { s: [1, 0.6, 1], low: '#a5689c' }).geometry();
    this.comets = ACROSS.map(([x, , z]) => { const p = this.add(new THREE.Mesh(pit, paint), x, 0.05, z); p.receiveShadow = true; const g = this.add(new THREE.Group(), x, 0, z), m = new THREE.Mesh(geo, paint), f = new THREE.Mesh(tail, glow); m.castShadow = true; g.add(m, f); return { p, g, f }; });
  }
  pose(t) {
    this.comets.forEach(({ p, g, f }, i) => {
      const [x, , z] = ACROSS[i], u = this.pieces[i].on, up = smooth(0.15, 1, u) ** 1.6, shake = u > 0 && u < 0.25 ? Math.sin(t * 60) * 0.08 : 0; g.visible = u < 1; p.scale.setScalar(Math.max(0.001, 1 - this.open)); p.visible = this.open < 1;
      g.position.set(x + shake + up * (x < 0 ? -7 : 7), 0.6 + up * 24, z - up * 16); g.rotation.set(0, 0, (x < 0 ? -0.25 : 0.25) * (1 - up)); g.scale.setScalar(1 - up * 0.4);
      // The tail burns upwards while it rests, and trails below when it flies.
      const down = u > 0.2; f.rotation.z = down ? Math.PI + (x < 0 ? -0.3 : 0.3) : 0; f.scale.set(1, (down ? 1.6 : 0.75) + Math.sin(t * 13 + i * 2) * 0.12, 1);
    });
  }
}
/** Eight planets find their way around a small sun. */
export class Planets extends Stop {
  kind = 'fly'; speed = 1.5;
  constructor(i) {
    super(i); this.aim = 3; this.c = [6, 6.4, -11];
    this.add(this.make((k) => k.cyl(1.5, 1.9, 0.5, '#8f9ae0', { low: '#4f559a', seg: 18 }).cyl(0.22, 0.42, 5, GOLD, { p: [0, 0.4, 0], low: '#c9821c', seg: 12 }).ball(0.42, GOLD, { p: [0, 2.6, 0], low: '#c9821c', seg: 12, rows: 9 })), this.c[0], 0, this.c[2]);
    this.sun = this.add(new THREE.Mesh(new Kit().ball(1.05, '#ffe47a', { low: '#ff9a3a', seg: 22, rows: 16 }).geometry(), glow), ...this.c);
    const LOOK = [['#d9a08a', '#9a5a5a', 0.26], ['#ffd08a', '#d98a3a', 0.36], ['#5fc0f0', '#2f7fc0', 0.4], ['#ff7a5a', '#b8402a', 0.32], ['#ffc8a0', '#c97a5a', 0.62], ['#ffe08a', '#d9a03a', 0.54, true], ['#8fe8e0', '#3fa8b0', 0.46], ['#7f8ff8', '#4a4ac0', 0.46]];
    this.planets = LOOK.map(([c, low, r, ring], n) => {
      const far = 1.7 + n * 0.42, m = this.add(this.make((k) => { k.ball(r, c, { low, seg: 16, rows: 12 }); if (ring) k.add(new THREE.TorusGeometry(r * 1.65, 0.07, 5, 26).rotateX(1.25), '#fff0cf', { s: [1, 0.8, 1] }); if (n === 2) k.ball(r * 0.6, '#7fd06a', { p: [-0.1, 0.12, r * 0.52], s: [1, 0.8, 0.8], low: '#4a9a4a', seg: 9, rows: 7 }); if (n === 4) k.add(new THREE.TorusGeometry(r, 0.07, 5, 24).rotateX(Math.PI / 2), '#e08a6a', {}); }));
      const orbit = this.add(new THREE.Mesh(new THREE.TorusGeometry(far, 0.028, 4, 56).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffe9c0', transparent: true, opacity: 0.6 })), ...this.c); orbit.rotation.x = 0.32; return { m, orbit, far };
    });
  }
  pose(t) {
    this.sun.scale.setScalar(1 + Math.sin(t * 2) * 0.04 + Math.sin(this.open * Math.PI) * 0.3);
    this.planets.forEach(({ m, orbit, far }, i) => {
      const u = this.pieces[i].on, v = smooth(0, 0.9, u), a = t * (1.5 / Math.sqrt(1 + i)) + i * 2.4, x = Math.cos(a) * far, z = Math.sin(a) * far, to = [this.c[0] + x, this.c[1] - z * Math.sin(0.32), this.c[2] + z * Math.cos(0.32)];
      m.visible = u > 0; arc(m, MOUTH, to, v, 1.5); m.rotation.y = t; m.scale.setScalar(0.3 + 0.7 * v); orbit.visible = u > 0.5; orbit.scale.setScalar(Math.max(0.001, smooth(0.5, 1, u)));
    });
  }
}
/** A rainbow grows across the water, from cloud to cloud. */
export class Rainbow extends Stop {
  speed = 0.9;
  constructor(i) {
    super(i); const [z0, len] = WATER, deep = (this.deep = len / PIECES), HUES = ['#ff5a6e', '#ff9a4a', '#ffd84a', '#7fd85a', '#4fc3f0', '#6f7ff0', '#c07af0'], k = new Kit(), c = new Kit();
    HUES.forEach((h, n) => k.box(0.8, 0.3, deep, h, { p: [(n - 3) * 0.8, -0.24, -deep / 2], low: h })); const geo = k.geometry();
    this.bands = this.pieces.map((_, n) => this.add(new THREE.Mesh(geo, glow), 0, 0, z0 - n * deep));
    for (const z of [z0 + 0.3, z0 - len - 0.3]) for (const s of [-1, 1]) for (const [x, y, r] of [[3.4, -0.1, 0.9], [4.4, -0.35, 0.75], [3.9, 0.45, 0.65], [2.9, -0.5, 0.7]]) c.ball(r, '#ffffff', { p: [s * x, y, z], low: '#e8c8e8', seg: 14, rows: 10 }); this.add(c.mesh(paint));
    this.front = this.add(new THREE.Mesh(new Kit().add(star(0.6, 0.16), '#ffffff', { low: '#ffe47a' }).geometry(), glow));
  }
  pose(t) {
    const z0 = this.bands[0].position.z; let end = 0;
    this.bands.forEach((m, i) => { const u = smooth(0, 1, this.pieces[i].on); m.visible = u > 0; m.scale.z = Math.max(0.001, u); m.position.y = Math.sin(t * 2 + i * 0.7) * 0.025; end = Math.max(end, u && i + u); });
    this.front.visible = end > 0 && this.open < 1; this.front.position.set(0, 1 + Math.sin(t * 4) * 0.15, z0 - end * this.deep); this.front.rotation.y = t * 3; this.front.scale.setScalar(Math.max(0.001, 1 - this.open));
  }
}
/** A rocket, built from eight parts. Then it takes off. */
export class Rocket extends Build {
  constructor(i) {
    super(i); const W = '#fff4e8', L = '#d8b8c8', R = '#f2385a', RL = '#b81f40', up = [0, 9, 0], tube = (y, h, a, b, c = W, l = L) => (k) => k.cyl(a, b, h, c, { p: [0, y, 0], low: l, seg: 22 });
    const fin = (s) => (k) => { const f = new THREE.Shape(); f.moveTo(0, 0); f.lineTo(1.35, -1.25); f.lineTo(1.35, -0.2); f.quadraticCurveTo(0.9, 1.1, 0, 1.7); f.closePath(); k.add(new THREE.ExtrudeGeometry(f, { depth: 0.24, bevelEnabled: true, bevelSize: 0.06, bevelThickness: 0.06, bevelSegments: 2 }).translate(0, 0, -0.12), R, { p: [s * 1.12, 1.75, 0], r: [0, s < 0 ? Math.PI : 0, 0], low: RL }); };
    this.build(2.6, -10, [
      [(k) => k.cyl(0.62, 0.95, 0.75, '#5b6f80', { p: [0, 0.45, 0], seg: 18, low: '#3f5262' }), up], [(k) => { tube(1.15, 1.5, 1.3, 1.1)(k); k.cyl(1.33, 1.3, 0.22, R, { p: [0, 1.5, 0], seg: 22, low: RL }); }, up], [fin(-1), [-7, 0, 0]], [fin(1), [7, 0, 0]],
      [(k) => { tube(2.65, 1.6, 1.3, 1.3)(k); k.add(new THREE.TorusGeometry(0.55, 0.13, 8, 22), GOLD, { p: [0, 3.45, 1.28], low: '#c9821c' }).cyl(0.52, 0.52, 0.1, '#6fc8f0', { centered: true, p: [0, 3.45, 1.27], r: [Math.PI / 2, 0, 0], seg: 20, low: '#2f8fc8' }); }, up],
      [(k) => { tube(4.25, 1.2, 1.12, 1.3)(k); k.add(star(0.34, 0.06), '#ffc62e', { p: [0, 4.85, 1.25], r: [-0.14, 0, 0], low: '#f2a52c' }); }, up], [(k) => k.add(new THREE.ConeGeometry(1.14, 1.9, 22), R, { p: [0, 6.38, 0], low: RL }), up], [(k) => k.cyl(0.05, 0.05, 0.7, GOLD, { p: [0, 7.2, 0], seg: 6 }).ball(0.22, GOLD, { p: [0, 7.95, 0], seg: 10, rows: 8 }), up],
    ], 1.8);
    this.pad = this.add(this.make((k) => k.cyl(1.9, 2.2, 0.35, '#8f9ae0', { low: '#4f559a', seg: 20 })), 2.6, 0, -10);
    this.fire = new THREE.Mesh(new Kit().add(new THREE.ConeGeometry(0.75, 2.6, 14), '#ffe47a', { p: [0, -0.8, 0], r: [Math.PI, 0, 0], low: '#ff6a2b' }).geometry(), glow); this.whole.add(this.fire);
  }
  after(t) { const o = this.open, up = clamp((o - 0.3) / 0.7, 0, 1); this.whole.position.set(2.6 + (o > 0 && o < 0.35 ? Math.sin(t * 60) * 0.06 : 0), up * up * 34, -10 - up * up * 8); this.whole.visible = o < 1; this.fire.visible = o > 0; this.fire.scale.set(1, 0.7 + up + Math.sin(t * 30) * 0.15, 1); this.pad.visible = o < 1; this.pad.scale.setScalar(Math.max(0.001, 1 - smooth(0.6, 1, o))); }
}
/** Fallen stars go home, and together they draw a dragon in the sky. */
export class Dragonstars extends Stop {
  kind = 'fly'; speed = 1.8;
  constructor(i) {
    super(i); const geo = new Kit().add(star(0.85, 0.24), '#ffe47a', { low: '#ffb53a' }).geometry(), stand = new Kit().cyl(0.7, 0.9, 0.7, '#8f9ae0', { low: '#4f559a', seg: 8 }).geometry(), S = 1.1; this.off = dimmed();
    // Snout, brow, neck, wing, back, tail, belly and chest.
    this.sky = [[-5.2, 0.7], [-3.7, 2.5], [-1.7, 0.9], [0.4, 4.2], [1.5, 0.9], [5.4, 2.3], [1.3, -1.3], [-2.3, -1]].map(([x, y]) => [x * S - 3, 9.6 + y * S, -26]);
    this.stars = BOW.map((p) => { const b = this.add(new THREE.Mesh(stand, paint), ...p); b.castShadow = true; return this.add(new THREE.Mesh(geo, this.off)); });
    this.lines = this.sky.map((p, n) => { const q = this.sky[(n + 1) % PIECES], d = new THREE.Vector3(q[0] - p[0], q[1] - p[1], 0), m = this.add(new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 1, 6).translate(0, 0.5, 0), new THREE.MeshBasicMaterial({ color: '#fff0b0' })), ...p); m.userData.long = d.length(); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); return m; });
    const f = new THREE.Shape(); this.sky.forEach(([x, y], n) => f[n ? 'lineTo' : 'moveTo'](x, y)); f.closePath(); this.shape = this.add(new THREE.Mesh(new THREE.ShapeGeometry(f), new THREE.MeshBasicMaterial({ color: '#ffd98a', transparent: true, opacity: 0, depthWrite: false })), 0, 0, -26.2);
  }
  pose(t) {
    const v = this.pieces.map((p) => smooth(0.15, 1, p.on));
    this.stars.forEach((m, i) => { const [x, , z] = BOW[i], u = this.pieces[i].on; m.material = u > 0 ? glow : this.off; arc(m, [x, 1.7, z], this.sky[i], v[i], 3); m.rotation.y = Math.sin(t * 0.9 + i) * 0.4 + v[i] * 6.283; m.scale.setScalar(1 + Math.sin(t * 3 + i * 1.7) * 0.1 * v[i]); });
    this.lines.forEach((m, i) => { const s = smooth(0.9, 1, Math.min(v[i], v[(i + 1) % PIECES])); m.visible = s > 0; m.scale.set(1, Math.max(0.001, s * m.userData.long), 1); });
    this.shape.visible = this.open > 0; this.shape.material.opacity = this.open * (0.42 + Math.sin(t * 2) * 0.08);
  }
}

// The six places on the path. Each has eight pieces, and every right answer moves one.
// Local axes: the dragon stands at the origin and -z is the way ahead.
import * as THREE from 'three';
import { Kit, glow, paint } from './kit.js';
import { GROUND, RIVER, STOPS_AT, onPath } from './island.js';
import { clamp, makeRng, smooth } from './util.js';

export const PIECES = 8;
const wood = '#c98f52', woodLow = '#7d5230';

class Stop {
  constructor(i) {
    const p = onPath(STOPS_AT[i]); this.group = new THREE.Group(); this.group.position.set(p.x, GROUND, p.z); this.group.rotation.y = p.yaw;
    this.pieces = Array.from({ length: PIECES }, () => ({ on: 0, go: 0 })); this.open = 0; this.wantOpen = 0;
  }
  add(m, x = 0, y = 0, z = 0) { m.position.set(x, y, z); this.group.add(m); return m; }
  /** Jump straight to a state, without the animations. */
  reset(done) { this.pieces.forEach((p) => { p.on = p.go = done ? 1 : 0; }); this.open = this.wantOpen = done ? 1 : 0; this.pose(0, 0); }
  play(i) { this.pieces[i].go = 1; }
  finish() { this.wantOpen = 1; }
  world(x, y, z) { return this.group.localToWorld(new THREE.Vector3(x, y, z)); }
  update(dt, t) { for (const p of this.pieces) if (p.go > p.on) p.on = Math.min(1, p.on + dt / this.speed); this.open += clamp(this.wantOpen - this.open, -dt, dt * 0.7); this.pose(t, dt); }
  speed = 1; pose() {}
}

/** 1. A ring of stones around the nest. The egg itself belongs to the dragon. */
class Hatch extends Stop {
  constructor(i) {
    super(i); const k = new Kit(), rng = makeRng(3);
    for (let n = 0; n < 11; n++) { const a = n / 11 * 6.283 + 0.3; if (Math.abs(Math.cos(a)) < 0.35) continue; k.add(new THREE.IcosahedronGeometry(0.7 + rng() * 0.5, 1), n % 2 ? '#d9a560' : '#c98f52', { p: [Math.cos(a) * 6, 0.25, Math.sin(a) * 6], s: [1, 0.75, 1], flat: true, low: '#9a6236' }); }
    this.add(k.mesh(paint));
  }
}
/** 2. A bush with eight big berries. */
class Berries extends Stop {
  speed = 0.75;
  constructor(i, [leaf, leafLow, fruit, fruitLow] = ['#7dbf3c', '#3f8a35', '#f2385a', '#a5173a']) {
    super(i); const k = new Kit();
    for (const [x, y, z, r] of [[0, 1.8, 0, 2.1], [2, 1.3, 0.2, 1.5], [-2, 1.3, 0.1, 1.5], [0.8, 3, -0.3, 1.4], [-1, 2.9, -0.2, 1.3]]) k.ball(r, leaf, { p: [x, y, z], seg: 16, rows: 11, low: leafLow });
    this.add(k.mesh(paint), 3.4, 0, -7.5);
    const b = new Kit(); b.ball(0.5, fruit, { low: fruitLow, seg: 14, rows: 10 }).ball(0.12, '#fff', { p: [-0.18, 0.2, 0.36], seg: 6, rows: 5, low: '#fff' }); for (let n = 0; n < 4; n++) b.ball(0.16, '#63b52f', { p: [Math.cos(n * 1.57) * 0.15, 0.46, Math.sin(n * 1.57) * 0.15], s: [1.3, 0.4, 1], seg: 6, rows: 4 });
    const geo = b.geometry();
    this.at = [[-2.6, 1.7, 1.4], [-1.2, 1.2, 2], [0.4, 1.3, 2.2], [2, 1.2, 1.7], [-1.5, 3.2, 1.2], [0, 2.7, 1.9], [1.6, 3.2, 1.2], [3, 2, 1.1]].map(([x, y, z]) => [x + 3.4, y, z - 7.5]);
    this.berries = this.at.map((p) => { const m = new THREE.Mesh(geo, paint); m.castShadow = true; return this.add(m, ...p); });
  }
  pose(t) { this.berries.forEach((m, i) => { const u = this.pieces[i].on, [x, y, z] = this.at[i], e = u * u * (3 - 2 * u); m.position.set(x * (1 - e), y + (2.6 - y) * e + Math.sin(u * Math.PI) * 2, z + (-1.4 - z) * e); m.scale.setScalar(u >= 1 ? 0.001 : 1 - e * 0.35); m.rotation.y = u * 6; }); }
}
const crab = () => {
    const k = new Kit(), R = '#f0483a', L = '#a8231f';
    k.ball(0.62, R, { p: [0, 0.55, 0], s: [1.2, 0.72, 0.9], low: L, seg: 16, rows: 10 });
    for (const s of [-1, 1]) {
      k.cyl(0.05, 0.06, 0.4, R, { p: [s * 0.24, 0.85, 0.3], seg: 6 }).ball(0.17, '#fff', { p: [s * 0.24, 1.3, 0.32], seg: 10, rows: 8, low: '#fff' }).ball(0.09, '#3a2115', { p: [s * 0.22, 1.3, 0.45], seg: 8, rows: 6, low: '#3a2115' });
      k.ball(0.17, R, { p: [s * 0.85, 0.75, 0.35], low: L }).ball(0.33, R, { p: [s * 1.05, 1.12, 0.42], s: [0.8, 1.1, 0.6], low: L, seg: 12, rows: 8 }).add(new THREE.ConeGeometry(0.13, 0.36, 6), '#ffd15a', { p: [s * 0.95, 1.5, 0.42], r: [0, 0, s * 0.3] });
      for (const z of [-0.25, 0.05, 0.32]) k.cyl(0.05, 0.07, 0.62, L, { p: [s * 1.02, 0, z], r: [0, 0, s * 0.75], seg: 5 });
    }
    k.add(new THREE.TorusGeometry(0.16, 0.03, 5, 10, Math.PI), '#3a2115', { p: [0, 0.6, 0.53], r: [0.1, 0, Math.PI], low: '#3a2115' });
    return k.geometry();
};
const eyes = (k, y, z, r = 0.1, gap = 0.2) => { for (const s of [-1, 1]) k.ball(r * 1.7, '#ffffff', { p: [s * gap, y, z], s: [1, 1.1, 0.6], seg: 10, rows: 8, low: '#ffffff' }).ball(r, '#3a2115', { p: [s * gap * 0.92, y, z + r * 0.8], s: [1, 1.1, 0.6], seg: 8, rows: 6, low: '#3a2115' }); };
/** A sleepy boulder with a face: it rolls out of the way. */
const boulder = () => { const k = new Kit(); k.add(new THREE.IcosahedronGeometry(0.95, 1), '#b46a52', { p: [0, 0.85, 0], s: [1.05, 0.95, 0.95], flat: true, low: '#6a3a3a' }); eyes(k, 1.05, 0.8, 0.11, 0.27); k.add(new THREE.TorusGeometry(0.17, 0.04, 5, 10, Math.PI), '#3a2115', { p: [0, 0.72, 0.9], r: [0, 0, Math.PI], low: '#3a2115' }); for (const [x, y] of [[-0.6, 1.4], [0.55, 0.5]]) k.ball(0.13, '#ffb53a', { p: [x, y, 0.55], seg: 7, rows: 5, low: '#ff7a2b' }); return k.geometry(); };
const penguin = () => { const k = new Kit(); k.ball(0.72, '#3f5f8f', { p: [0, 0.85, 0], s: [1, 1.2, 0.9], low: '#27406a', seg: 16, rows: 12 }).ball(0.58, '#ffffff', { p: [0, 0.78, 0.22], s: [0.95, 1.15, 0.85], low: '#e3eef7', seg: 14, rows: 10 }); eyes(k, 1.32, 0.52, 0.09, 0.2); k.add(new THREE.ConeGeometry(0.13, 0.3, 7), '#ff9d2e', { p: [0, 1.12, 0.78], r: [Math.PI / 2, 0, 0] }); for (const s of [-1, 1]) k.ball(0.26, '#3f5f8f', { p: [s * 0.74, 0.85, 0], s: [0.4, 1.7, 0.8], r: [0, 0, s * 0.35], low: '#27406a', seg: 8, rows: 7 }).ball(0.22, '#ff9d2e', { p: [s * 0.3, 0.06, 0.3], s: [1, 0.4, 1.4], seg: 8, rows: 5 }); return k.geometry(); };
const hedgehog = () => { const k = new Kit(); k.ball(0.75, '#8f6ab8', { p: [0, 0.62, -0.1], s: [1.1, 0.9, 1], low: '#5a3f86', seg: 14, rows: 10 }).ball(0.5, '#ffe3c4', { p: [0, 0.5, 0.45], s: [1.1, 0.9, 0.9], low: '#f0c090', seg: 14, rows: 10 }).ball(0.11, '#3a2115', { p: [0, 0.55, 0.92], seg: 8, rows: 6, low: '#3a2115' }); eyes(k, 0.75, 0.8, 0.08, 0.2); for (let i = 0; i < 26; i++) { const a = i * 2.4, u = 0.25 + (i / 26) * 1.15, n = [Math.sin(u) * Math.cos(a), Math.cos(u), Math.sin(u) * Math.sin(a)]; if (n[2] > 0.45) continue; const q = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(...n))); k.add(new THREE.ConeGeometry(0.11, 0.46, 5), '#ffe08a', { p: [n[0] * 0.86, 0.62 + n[1] * 0.74, -0.1 + n[2] * 0.8], r: q.toArray().slice(0, 3), low: '#a878d0' }); } return k.geometry(); };

/** 3. Eight animals that block the way. */
class Block extends Stop {
  speed = 1.3;
  constructor(i, shape) {
    super(i); const geo = shape();
    this.at = Array.from({ length: PIECES }, (_, n) => [(n % 4 - 1.5) * 2.5 + (n > 3 ? 0.7 : -0.3), 0.1, -7.5 - Math.floor(n / 4) * 2.8]);
    this.crabs = this.at.map((p) => { const m = new THREE.Mesh(geo, paint); m.castShadow = true; return this.add(m, ...p); });
  }
  pose(t) { this.crabs.forEach((m, i) => { const u = this.pieces[i].on, [x, y, z] = this.at[i], s = x < 0 ? -1 : 1, e = u * u; m.visible = u < 1; m.position.set(x + s * e * 15 + Math.sin(t * 1.7 + i) * 0.18 * (1 - u), y + Math.abs(Math.sin(t * (u ? 22 : 3) + i * 2)) * (u ? 0.25 : 0.08), z); m.rotation.z = Math.sin(t * 20) * 0.1 * (u > 0 && u < 1 ? 1 : 0); m.scale.setScalar(1 - smooth(0.75, 1, u)); }); }
}
/** 4. A river. Planks fall into place, one by one. */
class Bridge extends Stop {
  speed = 0.8;
  constructor(i, [post, postLow, rail, plank, plankLow] = [wood, woodLow, '#fff0cf', '#f0a050', '#c0703a']) {
    super(i); const k = new Kit(), z0 = -(RIVER[0] - STOPS_AT[i] - 1.2), len = RIVER[1] - RIVER[0] + 2.4; this.deep = len / PIECES;
    for (const s of [-1, 1]) {
      for (const u of [0, 0.5, 1]) k.cyl(0.24, 0.28, 6.2, post, { p: [s * 2.7, -4.6, z0 - u * len], seg: 8, low: postLow }).ball(0.32, '#ffd15a', { p: [s * 2.7, 1.75, z0 - u * len], seg: 8, rows: 6 });
      for (const y of [-0.3, 1.1]) k.box(0.16, 0.16, len, y > 0 ? rail : post, { p: [s * 2.7, y, z0 - len / 2], low: postLow });
    }
    this.add(k.mesh(paint));
    const p = new Kit(); p.round(5.7, 0.3, this.deep * 0.9, 0.08, plank, { low: plankLow }); for (const s of [-1, 1]) p.ball(0.1, postLow, { p: [s * 2.35, 0.15, 0], s: [1, 0.5, 1], seg: 6, rows: 4 }); const geo = p.geometry();
    this.planks = this.pieces.map((_, n) => { const m = new THREE.Mesh(geo, paint); m.castShadow = m.receiveShadow = true; return this.add(m, 0, 0, z0 - (n + 0.5) * this.deep); });
  }
  pose() { this.planks.forEach((m, i) => { const u = this.pieces[i].on, d = 1 - u; m.visible = u > 0; m.position.y = 0.02 + d * d * 8 - Math.sin(smooth(0.8, 1, u) * Math.PI) * 0.12; m.rotation.set(0, d * 2.4, d * 1.2); }); }
}
/** 5. A stone gate with eight torches for the dragon to light. */
class Gate extends Stop {
  speed = 0.9;
  constructor(i, [S, L, T, door, doorLow, hot, hotLow] = ['#f6d78e', '#d3a055', '#49b7cf', '#b5713f', '#7d4a28', '#ffd84a', '#ff6a2b']) {
    super(i); const k = new Kit();
    for (const s of [-1, 1]) { k.box(2.8, 7.6, 2.6, S, { p: [s * 4.3, -0.4, -15], taper: 0.86, low: L }).box(3, 0.5, 2.9, T, { p: [s * 4.3, 5.2, -15] }).box(3.1, 0.7, 3, S, { p: [s * 4.3, 7, -15], low: L }); }
    k.box(11.6, 1.7, 2.2, S, { p: [0, 7.2, -15], low: L }).box(11.8, 0.4, 2.4, T, { p: [0, 7.6, -15] });
    for (const s of [-1, 0, 1]) k.add(new THREE.ConeGeometry(0.7, 1.5, 4), '#f0602a', { p: [s * 3.4, 9.6, -15], low: '#bb3413' });
    this.add(k.mesh(paint));
    const d = new Kit(); d.box(6.2, 7, 0.7, door, { low: doorLow }); for (const x of [-2, 0, 2]) d.box(0.14, 7, 0.8, doorLow, { p: [x, 0, 0] }); for (const y of [1.4, 5]) d.box(6.2, 0.5, 0.85, '#5b6f80', { p: [0, y, 0], low: '#3f5262' });
    d.ball(0.85, '#ffd15a', { p: [0, 3.4, 0.35], s: [1, 1, 0.35], seg: 20, rows: 10, low: '#e0922a' }); this.door = this.add(d.mesh(paint), 0, -0.2, -15);
    const p = new Kit(); p.cyl(0.42, 0.55, 1.7, S, { low: L, seg: 10 }).cyl(0.52, 0.52, 0.22, T, { p: [0, 1.2, 0], seg: 10 }).cyl(0.66, 0.34, 0.5, '#5b6f80', { p: [0, 1.7, 0], seg: 10 }); const post = p.geometry();
    const f = new Kit().add(new THREE.LatheGeometry([[0, 0], [0.4, 0.25], [0.5, 0.6], [0.3, 1.05], [0, 1.8]].map((q) => new THREE.Vector2(...q)), 8), hot, { low: hotLow }).geometry();
    this.shot = this.add(new THREE.Mesh(new Kit().ball(0.36, '#ffd84a', { low: '#ff7a2b' }).geometry(), glow)); this.shot.visible = false;
    this.at = Array.from({ length: PIECES }, (_, n) => [(n % 2 ? 1 : -1) * 4.4, 0, -4.4 - Math.floor(n / 2) * 2.6]);
    this.flames = this.at.map((q) => { const m = new THREE.Mesh(post, paint); m.castShadow = true; this.add(m, ...q); return this.add(new THREE.Mesh(f, glow), q[0], 2.15, q[2]); });
  }
  pose(t) {
    this.shot.visible = false;
    this.flames.forEach((m, i) => {
      const u = this.pieces[i].on, [x, , z] = this.at[i], hit = 0.6;
      if (u > 0 && u < hit) { const v = u / hit; this.shot.visible = true; this.shot.position.set(x * v, 2.1 + Math.sin(v * Math.PI) * 1.2 + v * 0.3, -1.3 + (z + 1.3) * v); this.shot.scale.setScalar(0.6 + v * 0.7); }
      const s = smooth(hit, 1, u); m.visible = s > 0; m.scale.set(s, s * (1 + Math.sin(t * 9 + i * 2) * 0.12), s); m.rotation.z = Math.sin(t * 6 + i) * 0.08;
    });
    this.door.position.y = -0.2 - smooth(0, 1, this.open) * 7.3;
  }
}
/** 6. Eight nests. Chicks hatch and fly, and the dragon's wings grow with them. */
class Nests extends Stop {
  speed = 2.2;
  constructor(i, [stand, standLow, colors] = [wood, woodLow, [['#ffc62e', '#e0851a'], ['#22a7c4', '#11607a'], ['#f2557a', '#a5173a'], ['#7bbf35', '#3f7f1f']]]) {
    super(i); const n = new Kit(), rng = makeRng(6);
    n.cyl(0.75, 0.95, 1.3, stand, { low: standLow, seg: 9 }).cyl(0.95, 0.6, 0.35, '#8a5a33', { p: [0, 1.25, 0], seg: 12 });
    for (let q = 0; q < 24; q++) { const a = q / 24 * 6.283; n.cyl(0.06, 0.06, 0.8, q % 2 ? '#c98f52' : '#a87445', { centered: true, p: [Math.cos(a) * 0.86, 1.5 + rng() * 0.2, Math.sin(a) * 0.86], r: [Math.PI / 2, 0, a + (rng() - 0.5) * 0.6], seg: 5 }); }
    const nest = n.geometry(), egg = new Kit().ball(0.42, '#ffffff', { s: [1, 1.28, 1], low: '#dcd3ff', seg: 14, rows: 10 }).geometry();
    const bird = (c, low) => { const k = new Kit(); k.ball(0.42, c, { low, seg: 14, rows: 10 }).ball(0.28, '#fff4d8', { p: [0, -0.08, 0.2], seg: 10, rows: 8 }).add(new THREE.ConeGeometry(0.1, 0.25, 6), '#ff9d2e', { p: [0, 0.05, 0.5], r: [Math.PI / 2, 0, 0] }); for (const s of [-1, 1]) k.ball(0.08, '#3a2115', { p: [s * 0.17, 0.15, 0.36], seg: 8, rows: 6, low: '#3a2115' }); return k.geometry(); };
    const kinds = colors.map((c) => bird(...c));
    const wing = (s) => new Kit().tris([[0, 0, -0.2], [s * 0.85, 0.1, -0.1], [0, 0, 0.2]].sort(() => 0), '#ffffff', { low: '#dfe8ee' }).geometry();
    const two = paint.clone(); two.side = THREE.DoubleSide;
    this.at = Array.from({ length: PIECES }, (_, q) => { const a = (q / (PIECES - 1) - 0.5) * 2.5; return [Math.sin(a) * 8.2, 0, -3.5 - Math.cos(a) * 7]; });
    this.birds = this.at.map((p, q) => {
      const m = new THREE.Mesh(nest, paint); m.castShadow = true; this.add(m, ...p); const e = this.add(new THREE.Mesh(egg, paint), p[0], 1.95, p[2]), g = this.add(new THREE.Group(), p[0], 2, p[2]);
      g.add(new THREE.Mesh(kinds[q % 4], paint)); const w = [-1, 1].map((s) => { const x = new THREE.Mesh(wing(s), two); x.position.set(s * 0.3, 0.1, 0); g.add(x); return x; }); return { e, g, w };
    });
  }
  pose(t) {
    this.birds.forEach(({ e, g, w }, i) => {
      const u = this.pieces[i].on, [x, , z] = this.at[i]; e.visible = u < 0.3; e.rotation.z = u > 0 ? Math.sin(t * 40) * 0.2 : 0; g.visible = u >= 0.3;
      const v = smooth(0.35, 1, u), a = t * 0.55 + i * 0.785, r = 7 + (i % 3); // then they circle above the clearing
      g.position.set(x * (1 - v) + Math.sin(a) * r * v, 2 + v * (6.5 + Math.sin(t + i) * 0.7) + Math.sin(smooth(0.3, 0.5, u) * Math.PI) * 0.8, z * (1 - v) + (-6 + Math.cos(a) * r) * v); g.rotation.y = v > 0.3 ? a + Math.PI / 2 : 0;
      w.forEach((m, s) => { m.rotation.z = (s ? 1 : -1) * Math.sin(t * 16 + i) * 0.8; });
    });
  }
}
/** 7. Eight blocks drop into place and become a tower. */
class Stack extends Stop {
  speed = 0.8;
  constructor(i, [A, AL, B, BL, roof, roofLow]) {
    super(i); this.x = 6; this.z = -11; this.aim = 3.4; // beside the path, so nobody walks through it
    const step = 1.02, block = (n) => { const k = new Kit(), r = 2.1 - n * 0.12, [c, l] = n % 2 ? [B, BL] : [A, AL]; if (n < 7) { k.cyl(r - 0.05, r, step, c, { low: l, seg: 14 }); if (n % 3 === 1) for (const q of [-0.5, 0.55]) k.round(0.55, 0.62, 0.2, 0.08, '#5b3a4a', { p: [Math.sin(q) * r * 0.97, step / 2, Math.cos(q) * r * 0.97], r: [0, q, 0], low: '#3a2430' }); }
      else { k.add(new THREE.ConeGeometry(2, 2.4, 14), roof, { p: [0, 1.2, 0], low: roofLow }).ball(0.32, '#ffd15a', { p: [0, 2.5, 0], seg: 12, rows: 8 }); } return k.geometry(); };
    const f = new Kit(); f.cyl(2.5, 2.8, 0.35, AL, { p: [0, -0.1, 0], seg: 16 }); this.add(f.mesh(paint), this.x, 0, this.z);
    this.blocks = this.pieces.map((_, n) => { const m = new THREE.Mesh(block(n), paint); m.castShadow = m.receiveShadow = true; m.userData.y = 0.25 + n * step; return this.add(m, this.x, 0, this.z); });
  }
  pose() { this.blocks.forEach((m, i) => { const u = this.pieces[i].on, d = 1 - u, land = Math.sin(smooth(0.8, 1, u) * Math.PI); m.visible = u > 0; m.position.y = m.userData.y + d * d * 9; m.rotation.y = d * 2.5; m.scale.set(1 + land * 0.08, 1 - land * 0.12, 1 + land * 0.08); }); }
}
/** 8. Eight lanterns or stars light up and rise into the sky. */
class Rise extends Stop {
  speed = 1.8;
  constructor(i, star) {
    super(i); const k = new Kit();
    if (star) { const s = new THREE.Shape(); for (let n = 0; n < 10; n++) { const r = n % 2 ? 0.42 : 0.95, a = Math.PI / 2 + n * 0.6283; s[n ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); } k.add(new THREE.ExtrudeGeometry(s, { depth: 0.25, bevelEnabled: true, bevelSize: 0.1, bevelThickness: 0.1, bevelSegments: 2 }).translate(0, 0, -0.12), '#ffe47a', { low: '#ffb53a' }); }
    else { k.add(new THREE.LatheGeometry([[0.38, -0.8], [0.72, -0.3], [0.86, 0.25], [0.62, 0.8], [0, 0.95]].map((p) => new THREE.Vector2(...p)), 12), '#ffd070', { low: '#ff6a3a' }); k.cyl(0.4, 0.4, 0.14, '#a8432a', { p: [0, -0.92, 0], seg: 12, low: '#a8432a' }); }
    const geo = k.geometry(), dim = new Kit().cyl(0.7, 0.9, 0.7, star ? '#8f9ae0' : '#8a4a40', { low: star ? '#4f559a' : '#4a2a30', seg: 8 }).geometry();
    this.at = Array.from({ length: PIECES }, (_, q) => { const a = (q / (PIECES - 1) - 0.5) * 2.3; return [Math.sin(a) * 7.6, 0, -4 - Math.cos(a) * 6.5]; });
    this.off = new THREE.MeshLambertMaterial({ vertexColors: true, color: '#8a86a0' });
    this.lights = this.at.map((p) => { const b = new THREE.Mesh(dim, paint); b.castShadow = true; this.add(b, ...p); return this.add(new THREE.Mesh(geo, this.off), p[0], 1.6, p[2]); });
  }
  pose(t) { this.lights.forEach((m, i) => { const u = this.pieces[i].on, [x, , z] = this.at[i], v = smooth(0.15, 1, u); m.material = u > 0 ? glow : this.off; m.position.set(x * (1 + v * 0.25) + Math.sin(t * 0.8 + i) * 0.3 * v, 1.65 + v * (5.6 + (i % 3) * 1.3) + Math.sin(t * 1.3 + i * 2) * 0.25 * v, z - v * 3); m.rotation.y = Math.sin(t * 0.9 + i) * 0.5; m.scale.setScalar(1 + Math.sin(smooth(0, 0.3, u) * Math.PI) * 0.4); }); }
}

const ice = ['#d6ecfa', '#7fa9cc'], dusk = ['#b88ad0', '#6a4a90'];
/** Six stops for each island. The fourth is always the bridge, because that is where the river runs. */
const PLACES = [
  [[Hatch], [Berries], [Block, crab], [Bridge], [Gate], [Nests]],
  [[Block, boulder], [Berries, ['#d98a3a', '#9a4a2a', '#ff5a2b', '#a8231f']], [Stack, ['#d9805a', '#8a4632', '#ffd9a0', '#d98a52', '#f0602a', '#a8331f']], [Bridge, ['#8a4a40', '#4a2a30', '#ffd9a0', '#d9a07a', '#8a5a4a']], [Gate, ['#d9805a', '#8a4632', '#ffb53a', '#7a4a4a', '#4a2a30', '#ffd84a', '#ff6a2b']], [Rise, false]],
  [[Block, penguin], [Berries, ['#e8f4fc', '#8fb8d8', '#4a7fe0', '#2a4a9a']], [Stack, [...ice, '#ffffff', '#b5d5e8', '#4aa3e0', '#2a6aa8']], [Bridge, ['#7fa9cc', '#4f7a9f', '#ffffff', '#cfeafb', '#7fb6dc']], [Gate, [...ice, '#4aa3e0', '#9fc8e6', '#5f8fb8', '#ffd84a', '#ff6a2b']], [Nests, ['#a9cbe0', '#6f9cc4', [['#ffffff', '#b5d5e8'], ['#6fb6ee', '#2a6aa8'], ['#ff8fa8', '#c0507a'], ['#ffd54a', '#e0922a']]]]],
  [[Berries, ['#6fc8a8', '#3a8a8f', '#ffe08a', '#f2a03a']], [Block, hedgehog], [Stack, [...dusk, '#ffe3c4', '#dc9c8c', '#6f7fe0', '#4a4a9a']], [Bridge, ['#8f9ae0', '#4f559a', '#ffe08a', '#d8b0f0', '#8a6ac0']], [Gate, [...dusk, '#ffe08a', '#6f7fe0', '#4a4a9a', '#9ff0ff', '#6f7fe0']], [Rise, true]],
];
export const makeStops = (land) => PLACES[land].map(([C, skin], i) => { const s = new C(i, skin); s.kind = C === Hatch ? 'egg' : C === Berries ? 'eat' : C === Gate ? 'fire' : C === Nests || C === Rise ? 'fly' : ''; return s; });

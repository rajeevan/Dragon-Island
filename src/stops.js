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
  constructor(i) {
    super(i); const k = new Kit();
    for (const [x, y, z, r] of [[0, 1.8, 0, 2.1], [2, 1.3, 0.2, 1.5], [-2, 1.3, 0.1, 1.5], [0.8, 3, -0.3, 1.4], [-1, 2.9, -0.2, 1.3]]) k.ball(r, '#7dbf3c', { p: [x, y, z], seg: 16, rows: 11, low: '#3f8a35' });
    this.add(k.mesh(paint), 3.4, 0, -7.5);
    const b = new Kit(); b.ball(0.5, '#f2385a', { low: '#a5173a', seg: 14, rows: 10 }).ball(0.12, '#fff', { p: [-0.18, 0.2, 0.36], seg: 6, rows: 5, low: '#fff' }); for (let n = 0; n < 4; n++) b.ball(0.16, '#63b52f', { p: [Math.cos(n * 1.57) * 0.15, 0.46, Math.sin(n * 1.57) * 0.15], s: [1.3, 0.4, 1], seg: 6, rows: 4 });
    const geo = b.geometry();
    this.at = [[-2.6, 1.7, 1.4], [-1.2, 1.2, 2], [0.4, 1.3, 2.2], [2, 1.2, 1.7], [-1.5, 3.2, 1.2], [0, 2.7, 1.9], [1.6, 3.2, 1.2], [3, 2, 1.1]].map(([x, y, z]) => [x + 3.4, y, z - 7.5]);
    this.berries = this.at.map((p) => { const m = new THREE.Mesh(geo, paint); m.castShadow = true; return this.add(m, ...p); });
  }
  pose(t) { this.berries.forEach((m, i) => { const u = this.pieces[i].on, [x, y, z] = this.at[i], e = u * u * (3 - 2 * u); m.position.set(x * (1 - e), y + (2.6 * this.scale() - y) * e + Math.sin(u * Math.PI) * 2, z + (-1.4 - z) * e); m.scale.setScalar(u >= 1 ? 0.001 : 1 - e * 0.35); m.rotation.y = u * 6; }); }
  scale() { return 0.85; }
}
/** 3. Eight crabs that block the way. */
class Crabs extends Stop {
  speed = 1.3;
  constructor(i) {
    super(i); const k = new Kit(), R = '#f0483a', L = '#a8231f';
    k.ball(0.62, R, { p: [0, 0.55, 0], s: [1.2, 0.72, 0.9], low: L, seg: 16, rows: 10 });
    for (const s of [-1, 1]) {
      k.cyl(0.05, 0.06, 0.4, R, { p: [s * 0.24, 0.85, 0.3], seg: 6 }).ball(0.17, '#fff', { p: [s * 0.24, 1.3, 0.32], seg: 10, rows: 8, low: '#fff' }).ball(0.09, '#3a2115', { p: [s * 0.22, 1.3, 0.45], seg: 8, rows: 6, low: '#3a2115' });
      k.ball(0.17, R, { p: [s * 0.85, 0.75, 0.35], low: L }).ball(0.33, R, { p: [s * 1.05, 1.12, 0.42], s: [0.8, 1.1, 0.6], low: L, seg: 12, rows: 8 }).add(new THREE.ConeGeometry(0.13, 0.36, 6), '#ffd15a', { p: [s * 0.95, 1.5, 0.42], r: [0, 0, s * 0.3] });
      for (const z of [-0.25, 0.05, 0.32]) k.cyl(0.05, 0.07, 0.62, L, { p: [s * 1.02, 0, z], r: [0, 0, s * 0.75], seg: 5 });
    }
    k.add(new THREE.TorusGeometry(0.16, 0.03, 5, 10, Math.PI), '#3a2115', { p: [0, 0.6, 0.53], r: [0.1, 0, Math.PI], low: '#3a2115' });
    const geo = k.geometry();
    this.at = Array.from({ length: PIECES }, (_, n) => [(n % 4 - 1.5) * 2.5 + (n > 3 ? 0.7 : -0.3), 0.1, -7.5 - Math.floor(n / 4) * 2.8]);
    this.crabs = this.at.map((p) => { const m = new THREE.Mesh(geo, paint); m.castShadow = true; return this.add(m, ...p); });
  }
  pose(t) { this.crabs.forEach((m, i) => { const u = this.pieces[i].on, [x, y, z] = this.at[i], s = x < 0 ? -1 : 1, e = u * u; m.visible = u < 1; m.position.set(x + s * e * 15 + Math.sin(t * 1.7 + i) * 0.18 * (1 - u), y + Math.abs(Math.sin(t * (u ? 22 : 3) + i * 2)) * (u ? 0.25 : 0.08), z); m.rotation.z = Math.sin(t * 20) * 0.1 * (u > 0 && u < 1 ? 1 : 0); m.scale.setScalar(1 - smooth(0.75, 1, u)); }); }
}
/** 4. A river. Planks fall into place, one by one. */
class Bridge extends Stop {
  speed = 0.8;
  constructor(i) {
    super(i); const k = new Kit(), z0 = -(RIVER[0] - STOPS_AT[i] - 1.2), len = RIVER[1] - RIVER[0] + 2.4; this.deep = len / PIECES;
    for (const s of [-1, 1]) {
      for (const u of [0, 0.5, 1]) k.cyl(0.24, 0.28, 6.2, wood, { p: [s * 2.7, -4.6, z0 - u * len], seg: 8, low: woodLow }).ball(0.32, '#ffd15a', { p: [s * 2.7, 1.75, z0 - u * len], seg: 8, rows: 6 });
      for (const y of [-0.3, 1.1]) k.box(0.16, 0.16, len, y > 0 ? '#fff0cf' : wood, { p: [s * 2.7, y, z0 - len / 2], low: y > 0 ? '#e6c98f' : woodLow });
    }
    this.add(k.mesh(paint));
    const p = new Kit(); p.round(5.7, 0.3, this.deep * 0.9, 0.08, '#f0a050', { low: '#c0703a' }); for (const s of [-1, 1]) p.ball(0.1, '#7d5230', { p: [s * 2.35, 0.15, 0], s: [1, 0.5, 1], seg: 6, rows: 4 }); const geo = p.geometry();
    this.planks = this.pieces.map((_, n) => { const m = new THREE.Mesh(geo, paint); m.castShadow = m.receiveShadow = true; return this.add(m, 0, 0, z0 - (n + 0.5) * this.deep); });
  }
  pose() { this.planks.forEach((m, i) => { const u = this.pieces[i].on, d = 1 - u; m.visible = u > 0; m.position.y = 0.02 + d * d * 8 - Math.sin(smooth(0.8, 1, u) * Math.PI) * 0.12; m.rotation.set(0, d * 2.4, d * 1.2); }); }
}
/** 5. A stone gate with eight torches for the dragon to light. */
class Gate extends Stop {
  speed = 0.9;
  constructor(i) {
    super(i); const k = new Kit(), S = '#f6d78e', L = '#d3a055', T = '#49b7cf';
    for (const s of [-1, 1]) { k.box(2.8, 7.6, 2.6, S, { p: [s * 4.3, -0.4, -15], taper: 0.86, low: L }).box(3, 0.5, 2.9, T, { p: [s * 4.3, 5.2, -15], low: '#1f93b2' }).box(3.1, 0.7, 3, S, { p: [s * 4.3, 7, -15], low: L }); }
    k.box(11.6, 1.7, 2.2, S, { p: [0, 7.2, -15], low: L }).box(11.8, 0.4, 2.4, T, { p: [0, 7.6, -15], low: '#1f93b2' });
    for (const s of [-1, 0, 1]) k.add(new THREE.ConeGeometry(0.7, 1.5, 4), '#f0602a', { p: [s * 3.4, 9.6, -15], low: '#bb3413' });
    this.add(k.mesh(paint));
    const d = new Kit(); d.box(6.2, 7, 0.7, '#b5713f', { low: '#7d4a28' }); for (const x of [-2, 0, 2]) d.box(0.14, 7, 0.8, '#8a5230', { p: [x, 0, 0] }); for (const y of [1.4, 5]) d.box(6.2, 0.5, 0.85, '#5b6f80', { p: [0, y, 0], low: '#3f5262' });
    d.ball(0.85, '#ffd15a', { p: [0, 3.4, 0.35], s: [1, 1, 0.35], seg: 20, rows: 10, low: '#e0922a' }); this.door = this.add(d.mesh(paint), 0, -0.2, -15);
    const p = new Kit(); p.cyl(0.42, 0.55, 1.7, S, { low: L, seg: 10 }).cyl(0.52, 0.52, 0.22, T, { p: [0, 1.2, 0], seg: 10 }).cyl(0.66, 0.34, 0.5, '#5b6f80', { p: [0, 1.7, 0], seg: 10 }); const post = p.geometry();
    const f = new Kit().add(new THREE.LatheGeometry([[0, 0], [0.4, 0.25], [0.5, 0.6], [0.3, 1.05], [0, 1.8]].map((q) => new THREE.Vector2(...q)), 8), '#ffd84a', { low: '#ff6a2b' }).geometry();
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
  constructor(i) {
    super(i); const n = new Kit(), rng = makeRng(6);
    n.cyl(0.75, 0.95, 1.3, wood, { low: woodLow, seg: 9 }).cyl(0.95, 0.6, 0.35, '#8a5a33', { p: [0, 1.25, 0], seg: 12 });
    for (let q = 0; q < 24; q++) { const a = q / 24 * 6.283; n.cyl(0.06, 0.06, 0.8, q % 2 ? '#c98f52' : '#a87445', { centered: true, p: [Math.cos(a) * 0.86, 1.5 + rng() * 0.2, Math.sin(a) * 0.86], r: [Math.PI / 2, 0, a + (rng() - 0.5) * 0.6], seg: 5 }); }
    const nest = n.geometry(), egg = new Kit().ball(0.42, '#ffffff', { s: [1, 1.28, 1], low: '#dcd3ff', seg: 14, rows: 10 }).geometry();
    const bird = (c, low) => { const k = new Kit(); k.ball(0.42, c, { low, seg: 14, rows: 10 }).ball(0.28, '#fff4d8', { p: [0, -0.08, 0.2], seg: 10, rows: 8 }).add(new THREE.ConeGeometry(0.1, 0.25, 6), '#ff9d2e', { p: [0, 0.05, 0.5], r: [Math.PI / 2, 0, 0] }); for (const s of [-1, 1]) k.ball(0.08, '#3a2115', { p: [s * 0.17, 0.15, 0.36], seg: 8, rows: 6, low: '#3a2115' }); return k.geometry(); };
    const kinds = [['#ffc62e', '#e0851a'], ['#22a7c4', '#11607a'], ['#f2557a', '#a5173a'], ['#7bbf35', '#3f7f1f']].map((c) => bird(...c));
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
export const makeStops = () => [Hatch, Berries, Crabs, Bridge, Gate, Nests].map((C, i) => new C(i));

// The places on Farm Island: sheep, apples, a windmill, frogs, a giant carrot and kites.
import * as THREE from 'three';
import { Carry } from './errands.js';
import { Kit, paint, paintTwoSided } from './kit.js';
import { ACROSS, BOW, PIECES, Stop, WATER, eyes } from './stop.js';
import { lerp, smooth } from './util.js';

const INK = '#3a2115', WOOD = '#c98f52', WOOD_LOW = '#7d5230', WHITE = '#ffffff', LEAF = '#63b52f', LEAF_LOW = '#34701a', PI = Math.PI;
const steps = (n) => [...Array(n).keys()];
const arc = (m, from, to, u, high) => m.position.set(lerp(from[0], to[0], u), lerp(from[1], to[1], u) + Math.sin(u * PI) * high, lerp(from[2], to[2], u));
const bump = (u, a = 0.8) => Math.sin(smooth(a, 1, u) * PI);

const sheep = (k) => {
  for (const [x, y, z, r] of [[0, 0.95, 0, 0.72], [0.38, 1.1, -0.3, 0.46], [-0.38, 1.1, -0.3, 0.46], [0.36, 1.05, 0.3, 0.44], [-0.36, 1.05, 0.3, 0.44], [0, 1.35, 0, 0.5], [0, 1, -0.65, 0.4]]) k.ball(r, WHITE, { p: [x, y, z], low: '#d5dbe6', seg: 11, rows: 8 });
  k.ball(0.4, '#5a4a5a', { p: [0, 1.35, 0.78], s: [0.85, 1, 0.95], low: '#3b3040', seg: 14, rows: 10 }).ball(0.32, WHITE, { p: [0, 1.7, 0.64], s: [1.1, 0.7, 0.9], low: '#d5dbe6', seg: 10, rows: 7 }); eyes(k, 1.45, 1.1, 0.075, 0.17);
  for (const s of [-1, 1]) { k.ball(0.2, '#5a4a5a', { p: [s * 0.42, 1.46, 0.7], s: [1.2, 0.45, 0.7], r: [0, 0, -s * 0.4], low: '#3b3040', seg: 8, rows: 6 }); for (const z of [-0.4, 0.35]) k.cyl(0.1, 0.12, 0.5, '#5a4a5a', { p: [s * 0.32, 0, z], low: '#3b3040', seg: 7 }); }
};
/** Sheep stand on the path. They jump over the fence, back into their field. */
export class Sheep extends Stop {
  speed = 1.1; aim = 1;
  constructor(i) {
    super(i); const x = 8, z = -9; this.add(this.make((k) => {
      for (const side of [-1, 1]) { for (let n = 0; n < 6; n++) k.round(0.26, 1.45, 0.26, 0.08, WHITE, { p: [side * 2.7, 0.65, (n - 2.5) * 1.55], low: '#d8cdbd' }); for (const y of [0.55, 1.05]) k.round(0.12, 0.2, 8, 0.05, WHITE, { p: [side * 2.7, y, 0], low: '#d8cdbd' }); }
      for (const end of [-1, 1]) for (const y of [0.55, 1.05]) k.round(5.4, 0.2, 0.12, 0.05, WHITE, { p: [0, y, end * 3.9], low: '#d8cdbd' });
      k.round(1.9, 0.6, 0.8, 0.1, WOOD, { p: [1.4, 0.3, -3], low: WOOD_LOW }).ball(0.75, '#f0c94a', { p: [1.4, 0.65, -3], s: [1.15, 0.5, 0.5], low: '#c99a2a' });
    }), x, 0, z);
    const k = new Kit(); sheep(k); const geo = k.geometry(); this.to = this.pieces.map((_, n) => [x + (n % 2 ? 1.05 : -1.15), 0, z + 2.7 - Math.floor(n / 2) * 1.75]);
    this.sheep = this.pieces.map(() => { const m = this.add(new THREE.Mesh(geo, paint)); m.castShadow = true; return m; });
  }
  pose(t) { this.sheep.forEach((m, i) => { const u = this.pieces[i].on, [x, , z] = ACROSS[i], go = u > 0 && u < 1, a = 0.2 * Math.sin(i * 2.3); arc(m, [x, 0, z], this.to[i], smooth(0, 1, u), 3.4); m.position.y += go ? 0 : Math.abs(Math.sin(t * 1.8 + i * 1.4)) * 0.07; m.rotation.set(go ? -Math.cos(u * PI) * 0.35 : 0, go ? 1.5 : lerp(a, a - 0.7, u), 0); }); }
}
/** Ripe apples go from the tree into the wheelbarrow. */
export class Apples extends Carry {
  high = 1.2; aim = 3;
  constructor(i) {
    super(i); const x = 6.4, z = -10.5;
    this.add(this.make((k) => { k.cyl(0.6, 1.05, 4, '#8a5a33', { p: [0, -0.3, 0], seg: 9, low: '#5f3d22' }); for (const [a, b, c, r] of [[0, 5.6, -0.4, 2.7], [2, 4.6, -0.2, 1.9], [-2, 4.7, -0.2, 1.9], [0.5, 4.4, 0.9, 1.7]]) k.ball(r, '#7dbf3c', { p: [a, b, c], low: '#3f8a35', seg: 16, rows: 11 }); }), x, 0, z);
    this.add(this.make((k) => { k.box(2, 0.85, 1.7, '#2f9be0', { p: [0, 0.5, 0], taper: 1.3, low: '#1a62a8' }).box(2.3, 0.05, 1.9, '#7d5230', { p: [0, 1.12, 0], low: '#7d5230' }).cyl(0.45, 0.45, 0.22, INK, { centered: true, p: [-1.5, 0.45, 0], r: [PI / 2, 0, 0], seg: 16 }).cyl(0.2, 0.2, 0.26, '#ffd15a', { centered: true, p: [-1.5, 0.45, 0], r: [PI / 2, 0, 0], seg: 10 }); for (const s of [-1, 1]) k.cyl(0.07, 0.07, 3.6, WOOD, { centered: true, p: [0.6, 0.85, s * 0.8], r: [0, 0, PI / 2 - 0.14], seg: 6 }).cyl(0.08, 0.08, 0.7, WOOD_LOW, { p: [0.95, 0, s * 0.7], seg: 6 }); }), 2.7, 0, -5.4);
    const apple = (c, low) => (k) => k.ball(0.42, c, { low, s: [1, 0.92, 1], seg: 14, rows: 10 }).cyl(0.04, 0.04, 0.28, WOOD_LOW, { p: [0, 0.32, 0], seg: 5 }).ball(0.13, LEAF, { p: [0.13, 0.48, 0], s: [1.4, 0.4, 0.8], low: LEAF_LOW, seg: 7, rows: 5 }), red = apple('#f2385a', '#a5173a'), green = apple('#c3dc3f', '#7fa01f');
    const spots = [[-2.7, 4.6, 1.5], [-1.2, 5.6, 2.2], [0.4, 6.4, 2], [1.9, 5.2, 1.7], [-1.5, 4, 1.6], [0.1, 4.9, 2.5], [1.2, 3.9, 2.3], [2.9, 4.2, 1.5]];
    this.carry(spots.map(([a, b, c], n) => [n % 3 === 2 ? green : red, [x + a, b, z + c], n < 6 ? [2.05 + (n % 3) * 0.68, 1.42, -5.05 - Math.floor(n / 3) * 0.75] : [2.4 + (n - 6) * 0.65, 1.98, -5.4]]));
  }
}
/** Eight pieces of canvas on the arms of a windmill, and then it turns. */
export class Windmill extends Stop {
  speed = 0.8; aim = 3.4;
  constructor(i) {
    super(i); const x = 6.2, z = -12.5; this.spin = 0;
    this.add(this.make((k) => { k.cyl(1.55, 2.5, 6.4, '#fff4dc', { seg: 10, low: '#e0b888' }).cyl(2.6, 2.75, 0.7, '#d9805a', { p: [0, -0.2, 0], seg: 10, low: '#a8503a' }).cyl(2.15, 2.15, 0.2, WOOD, { p: [0, 3, 0], seg: 10, low: WOOD_LOW }).add(new THREE.SphereGeometry(1.75, 14, 8, 0, 6.2832, 0, 1.6), '#d9503a', { p: [0, 6.35, 0], s: [1, 1.05, 1], low: '#a8331f' }).round(1.1, 1.8, 0.3, 0.1, '#a8603f', { p: [0, 0.95, 2.3], r: [-0.14, 0, 0] }).cyl(0.22, 0.22, 1.7, WOOD_LOW, { p: [0, 6.7, 0.7], r: [PI / 2, 0, 0], seg: 8 }); for (const s of [-0.75, 0.75]) k.round(0.6, 0.75, 0.2, 0.08, '#6fc4e0', { p: [s, 4.6, 1.72], r: [-0.14, s * 0.4, 0] }); }), x, 0, z);
    this.sails = this.add(new THREE.Group(), x, 6.7, z + 2.3); this.sails.add(this.make((k) => { for (let n = 0; n < 4; n++) k.group({ r: [0, 0, (n * PI) / 2] }, () => k.box(0.2, 4.3, 0.18, WOOD, { low: WOOD_LOW })); k.ball(0.42, '#ffd15a', { low: '#e0922a' }); }));
    const cloth = [['#ffffff', '#e8dcc8'], ['#f2385a', '#c9203f']].map(([c, low]) => new Kit().round(1.05, 1.75, 0.12, 0.05, c, { p: [0.62, 0, 0], low }).geometry());
    this.cloths = this.pieces.map((_, n) => { const g = new THREE.Group(), m = new THREE.Mesh(cloth[Math.floor(n / 4)], paint); m.castShadow = true; m.position.y = n < 4 ? 1.55 : 3.4; g.rotation.z = (n % 4) * -PI / 2; g.add(m); this.sails.add(g); return m; });
  }
  pose(t, dt = 0) { this.spin -= dt * (0.05 + this.open * 1.5); this.sails.rotation.z = this.spin + PI / 4; this.cloths.forEach((m, i) => { const u = this.pieces[i].on, e = smooth(0, 0.7, u); m.visible = u > 0; m.scale.set(Math.max(0.02, e + bump(u, 0.5) * 0.15), 1, 1); m.position.z = (1 - e) * 3; }); }
}
/** Big lily leaves come up in the river, to hop on. The frogs beside them show how. */
export class Lilies extends Stop {
  hop = true; speed = 0.9;
  constructor(i) {
    super(i); const [z0, len] = WATER;
    const leaf = new THREE.CylinderGeometry(1.42, 1.3, 0.16, 26, 1, false, 0.35, 5.7), pads = ['#ff8fb8', '#ffffff', '#ffd54a'].map((c, n) => { const k = new Kit(); k.add(leaf, '#7dcf4a', { p: [0, -0.02, 0], low: '#3f8a35' }); k.group({ p: [n === 1 ? 0.95 : -0.95, 0.1, -0.55], s: 0.95 }, () => { for (let q = 0; q < 8; q++) { const a = q * 0.785; k.ball(0.25, c, { p: [Math.cos(a) * 0.26, 0.14, Math.sin(a) * 0.26], s: [1.25, 0.5, 0.55], r: [0, -a, 0.6], low: n === 0 ? '#d95a8c' : '#e8d8c8', seg: 8, rows: 6 }); } k.ball(0.16, '#ffb52a', { p: [0, 0.2, 0], seg: 8, rows: 6 }); }); return k.geometry(); });
    this.pads = this.pieces.map((_, n) => { const m = this.add(new THREE.Mesh(pads[n % 3], paintTwoSided), (n % 2 ? 1 : -1) * 0.85, 0, z0 - (n + 0.5) * (len / PIECES)); m.receiveShadow = m.castShadow = true; m.rotation.y = n * 2.1; return m; });
    const f = new Kit(); f.ball(0.5, '#6fcf3f', { p: [0, 0.42, 0], s: [1.1, 0.8, 1.1], low: '#3a8a24', seg: 14, rows: 10 }).ball(0.42, '#d8f0a0', { p: [0, 0.34, 0.2], s: [0.95, 0.7, 0.9], seg: 12, rows: 8 }); for (const s of [-1, 1]) f.ball(0.19, '#6fcf3f', { p: [s * 0.25, 0.82, 0.18], low: '#3a8a24', seg: 9, rows: 7 }).ball(0.22, '#4fae2f', { p: [s * 0.52, 0.18, -0.05], s: [0.8, 0.7, 1.5], low: '#2f7a1c', seg: 8, rows: 6 }); eyes(f, 0.86, 0.3, 0.07, 0.25); f.add(new THREE.TorusGeometry(0.2, 0.03, 5, 12, PI), INK, { p: [0, 0.52, 0.52], r: [0.2, 0, PI], low: INK }); const frog = f.geometry(), small = new Kit().add(leaf, '#5fb53a', { s: 0.6, low: '#2f7a35' }).geometry();
    this.frogs = [-1, 1, -1, 1].map((s, n) => { const z = z0 - (n + 0.6) * (len / 4), p = this.add(new THREE.Mesh(small, paintTwoSided), s * 4.2, -0.1, z), m = this.add(new THREE.Mesh(frog, paint), s * 4.2, 0, z); m.castShadow = true; m.rotation.y = -s * 0.5; p.rotation.y = n; return m; });
  }
  pose(t) {
    this.pads.forEach((m, i) => { const u = this.pieces[i].on, e = smooth(0, 0.75, u); m.visible = u > 0; m.position.y = -1.6 * (1 - e) + Math.sin(t * 1.4 + i) * 0.03; m.scale.setScalar(0.3 + 0.7 * e + bump(u, 0.5) * 0.12); });
    const now = this.pieces.findIndex((p) => p.on > 0 && p.on < 1), hop = now < 0 ? 0 : Math.sin(this.pieces[now].on * PI); this.frogs.forEach((m, i) => { m.position.y = 0 + (now >= 0 && now % 4 === i ? hop * 1.8 : 0) + Math.abs(Math.sin(t * 5 + i)) * this.open * 0.5; m.scale.y = 1 + Math.sin(t * 2.4 + i * 1.7) * 0.05; });
  }
}
/** A carrot as big as a tree. Eight rabbits pull, and with every one it comes up a little. */
export class Carrot extends Stop {
  speed = 0.9; aim = 3;
  constructor(i) {
    super(i); const x = 6.2, z = -12; this.at = [x, z];
    this.add(this.make((k) => { k.cyl(1.7, 3, 0.9, '#8a5a3a', { p: [0, -0.15, 0], seg: 16, low: '#5a3622' }); for (let n = 0; n < 9; n++) { const a = n * 0.7; k.ball(0.45, '#9a6844', { p: [Math.cos(a) * 2.3, 0.3, Math.sin(a) * 2.3], low: '#5a3622', seg: 7, rows: 5 }); } }), x, 0, z);
    this.carrot = this.add(this.make((k) => { k.add(new THREE.LatheGeometry([[0, -5.4], [0.35, -4.8], [0.95, -2.8], [1.4, -0.9], [1.45, -0.3], [1.05, 0.1], [0, 0.2]].map((p) => new THREE.Vector2(...p)), 18), '#ff9a2e', { low: '#e8641a' }); for (const [y, a, r] of [[-0.9, 0.3, 1.36], [-1.7, 1.2, 1.16], [-2.5, 0.1, 0.98], [-1.3, -0.7, 1.27]]) k.round(0.7, 0.09, 0.1, 0.03, '#d9601a', { p: [Math.sin(a) * r, y, Math.cos(a) * r], r: [0, a, 0], low: '#d9601a' }); for (let n = 0; n < 7; n++) { const a = n * 0.9; k.ball(0.5, n % 2 ? '#7dcf4a' : LEAF, { p: [Math.cos(a) * 0.55, 1.35 + (n % 3) * 0.25, Math.sin(a) * 0.55], s: [0.5, 2.5, 0.5], r: [Math.sin(a) * 0.35, 0, -Math.cos(a) * 0.35], low: LEAF_LOW, seg: 9, rows: 8 }); } k.group({ p: [0, -0.75, 1.3] }, () => eyes(k, 0, 0, 0.14, 0.38)); k.add(new THREE.TorusGeometry(0.22, 0.045, 5, 12, PI), INK, { p: [0, -1.15, 1.42], r: [0.15, 0, PI], low: INK }); }));
    const bunny = (c, low) => { const k = new Kit(); k.ball(0.42, c, { p: [0, 0.42, 0], s: [0.9, 1, 0.95], low, seg: 12, rows: 9 }).ball(0.36, c, { p: [0, 1, 0.1], low, seg: 12, rows: 9 }).ball(0.16, WHITE, { p: [0, 0.35, -0.42], seg: 7, rows: 5 }).ball(0.07, '#ff8fb8', { p: [0, 0.98, 0.45], seg: 6, rows: 5 }); eyes(k, 1.08, 0.4, 0.06, 0.15); for (const s of [-1, 1]) k.ball(0.14, c, { p: [s * 0.16, 1.55, 0], s: [0.75, 2.6, 0.5], r: [0, 0, -s * 0.12], low, seg: 8, rows: 7 }).ball(0.16, c, { p: [s * 0.22, 0.1, 0.18], s: [0.9, 0.6, 1.5], low, seg: 7, rows: 5 }).ball(0.12, c, { p: [s * 0.3, 0.62, 0.36], low, seg: 7, rows: 5 }); return k.geometry(); };
    const kinds = [bunny('#ffffff', '#d5dbe6'), bunny('#c99a6a', '#8a6038'), bunny('#a8a4b8', '#6f6a86')]; this.to = this.pieces.map((_, n) => [x - 1.5 - n * 0.32, 0, z + 2.6 + n * 0.95]);
    this.rope = this.add(this.make((k) => k.cyl(0.07, 0.07, 1, '#f0cf9a', { centered: true, r: [PI / 2, 0, 0], seg: 6 }))); this.bunnies = this.pieces.map((_, n) => { const m = this.add(new THREE.Mesh(kinds[n % 3], paint)); m.castShadow = true; return m; });
  }
  pose(t) {
    const n = this.pieces.reduce((a, p) => a + smooth(0.45, 1, p.on), 0), now = this.pieces.some((p) => p.on > 0 && p.on < 1), [x, z] = this.at, o = this.open, out = smooth(0, 0.5, o);
    this.carrot.position.set(x, 0.7 + n * 0.36 + out * 2.4 + Math.abs(Math.sin(o * PI * 2.5)) * (1 - o) * 1.6, z); this.carrot.rotation.z = Math.sin(t * 30) * (now ? 0.04 : 0) + Math.sin(t * 2) * 0.05 * o;
    const first = this.pieces.filter((p) => p.on > 0.5).length; this.rope.visible = first > 0 && o === 0; if (first) { const a = new THREE.Vector3(x - 0.4, 1.3 + n * 0.36, z + 0.6), b = new THREE.Vector3(...this.to[first - 1]).setY(0.65); this.rope.position.copy(a).lerp(b, 0.5); this.rope.scale.z = a.distanceTo(b); this.rope.lookAt(this.group.localToWorld(b)); }
    this.bunnies.forEach((m, i) => { const u = this.pieces[i].on, to = this.to[i], from = [to[0] + 6, 0, to[2] + 1]; m.visible = u > 0; arc(m, from, to, u, 0); m.position.y = u < 1 ? Math.abs(Math.sin(u * PI * 3)) * 0.9 : Math.abs(Math.sin(t * 7 + i)) * 0.7 * o; m.rotation.set(o || u < 1 ? 0 : -0.25 - Math.sin(t * 3) * 0.05, u < 1 ? -1.4 : lerp(2.8, 0.1, o), 0); });
  }
}
/** Kites lie in the grass. The wind takes them up, one by one. */
export class Kites extends Stop {
  kind = 'fly'; speed = 1.7;
  constructor(i) {
    super(i); const stake = new Kit().cyl(0.12, 0.2, 1.1, WOOD, { low: WOOD_LOW, seg: 7 }).ball(0.24, '#ffd15a', { p: [0, 1.15, 0], seg: 9, rows: 7 }).geometry(), line = new THREE.CylinderGeometry(0.025, 0.025, 1, 4).rotateX(PI / 2), thread = new THREE.MeshBasicMaterial({ color: '#fff8e8' });
    const colors = [['#f2385a', '#ffd54a'], ['#2f9be0', '#ffffff'], ['#ffc62e', '#f0602a'], ['#63b52f', '#fff0cf'], ['#9a5fd0', '#ff8fb8'], ['#ff8a3a', '#ffffff'], ['#22a7c4', '#ffd54a'], ['#ff8fb8', '#9a5fd0']];
    this.kites = BOW.map(([x, , z], n) => {
      const m = this.add(new THREE.Mesh(stake, paint), x, 0, z); m.castShadow = true; const [a, b] = colors[n], g = this.add(new THREE.Group()), P = [[0, 1.35, 0], [1, 0.3, 0], [0, -1.35, 0], [-1, 0.3, 0]], O = [0, 0.3, 0.22];
      g.add(this.make((k) => { P.forEach((p, q) => k.tris([O, P[(q + 1) % 4], p], q % 2 ? a : b, { low: q % 2 ? a : b })); }, paintTwoSided));
      const tail = steps(4).map((q) => { const w = this.make((k) => { for (const s of [-1, 1]) k.add(new THREE.ConeGeometry(0.16, 0.34, 5), q % 2 ? a : b, { p: [s * 0.17, 0, 0], r: [0, 0, s * PI / 2], low: q % 2 ? a : b }); }); g.add(w); return w; }), l = this.add(new THREE.Mesh(line, thread)); return { g, l, tail, x, z };
    });
  }
  pose(t) {
    this.kites.forEach(({ g, l, tail, x, z }, i) => {
      const u = this.pieces[i].on, e = smooth(0, 1, u), a = new THREE.Vector3(x, 1.1, z), b = new THREE.Vector3(x * 1.15 + Math.sin(t * 0.9 + i * 1.7) * 0.5 * e, lerp(0.75, 6 + (i % 3) * 1.25, e) + Math.sin(t * 1.3 + i) * 0.3 * e, z - e * 2.4 + 0.5);
      g.position.copy(b); g.rotation.set(lerp(-1.25, -0.15, e), 0, Math.sin(t * 1.1 + i * 2) * 0.22 * e + (1 - e) * (i - 3.5) * 0.3); tail.forEach((w, q) => { w.position.set(Math.sin(t * 3 + q * 0.9 + i) * 0.16 * (q + 1) * e, -1.6 - q * 0.45, 0); w.rotation.z = Math.sin(t * 3 + q) * 0.4; });
      l.position.copy(a).lerp(b, 0.5); l.scale.z = a.distanceTo(b); l.lookAt(this.group.localToWorld(b.clone())); l.visible = u > 0;
    });
  }
}

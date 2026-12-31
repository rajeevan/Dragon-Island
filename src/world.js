// The map of all islands: small ones in one round sea, Challenge Island in the middle, with the dragon flying from one to the next.
// It is a scene of its own, and borrows the dragon and the child from the game.
import * as THREE from 'three';
import { PLANTS, sea } from './island.js';
import { Kit, glow, paint, paintTwoSided } from './kit.js';
import { CHALLENGE_LAND, LANDS, SHAPES, SHAPE_LAND } from './lands.js';
import { spot } from './kid.js';
import { PER_ISLAND } from './lessons.js';
import { clamp, damp, makeRng, smooth } from './util.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), TOP = 1.5, R = 7;
/** Every island on the map: the islands of the journey, then the side quests: Shape Island and Challenge Island. */
const ALL = [...LANDS, SHAPE_LAND, CHALLENGE_LAND];
/** How much bigger an island is drawn: Challenge Island, in the middle, is the biggest. */
const BIG = ALL.map((_, i) => (i === SHAPES + 1 ? 1.9 : 1));
/** Where the islands lie: round. Challenge Island in the middle with Shape Island beside it (above it on a tall screen), and the journey in one ring round them,
 * starting at the bottom and going round the clock. The ring is drawn out a little to fit the screen: wider on a wide screen, taller on a tall one. */
const places = (w, h) => { const sx = w > h ? 1.45 : 1, sz = w > h ? 1 : 1.3, n = LANDS.length, r = 60; return ALL.map((_, i) => {
  if (i === SHAPES + 1) return w > h ? V(-12, 0, 2) : V(0, 0, 8);
  if (i === SHAPES) return w > h ? V(26, 0, -2) : V(0, 0, -27);
  const a = Math.PI / 2 + (i / n) * Math.PI * 2; return V(-Math.cos(a) * r * sx, 0, Math.sin(a) * r * sz);
}); };
/** From this zoom on, the map shows every name and rope bridges; further out, stepping stones. */
export const CLOSE = 1.45, MOST = 2.6;
/** What joins two islands. It is whole once the next island is open; until then only the first part is there. */
function bridge(rope, a, b, open) {
  const k = new Kit(), d = b.clone().sub(a), len = Math.max(3, d.length() - R * 1.72), n = Math.max(3, Math.round(len / (rope ? 0.95 : 2.7))), last = open ? n : Math.ceil(n * 0.34);
  const y = (u) => (rope ? 1.05 - Math.min(1.1, len * 0.09) * 4 * u * (1 - u) : -0.15);
  if (rope) {
    for (let i = 0; i <= last; i++) { const u = i / n; k.box(2.5, 0.26, 0.74, i % 2 ? '#d9a05c' : '#c98a48', { p: [0, y(u), -u * len], r: [0, Math.sin(i * 9) * 0.05, 0], low: '#8a5a33' }); }
    for (const s of [-1, 1]) { for (const u of open ? [0, 1] : [0]) k.cyl(0.24, 0.3, 2.6, '#8a5a33', { p: [s * 1.35, 0.4, -u * len], seg: 8, low: '#5a3418' }).ball(0.34, '#ffd15a', { p: [s * 1.35, 3.1, -u * len] }); for (let i = 0; i < last; i++) { const u = (i + 0.5) / n; k.box(0.13, 0.13, len / n + 0.12, '#fff0cf', { p: [s * 1.35, y(u) + 1.5, -u * len], low: '#cda766' }); if (i % 2) k.box(0.09, 1.4, 0.09, '#fff0cf', { p: [s * 1.35, y(u) + 0.1, -u * len], low: '#cda766' }); } }
  } else for (let i = 0; i <= last; i++) { const u = i / n; k.cyl(0.95, 1.1, 0.75, i % 2 ? '#fff0cf' : '#f0d9a8', { p: [Math.sin(i * 2.4) * 0.4, y(u), -u * len], seg: 11, low: '#b08a5a' }); }
  const m = new THREE.Mesh(k.geometry(), paint), dir = d.clone().normalize(); m.castShadow = m.receiveShadow = true; m.position.copy(a).addScaledVector(dir, R * 0.86); m.rotation.y = Math.atan2(-dir.x, -dir.z); return m;
}
/** What makes an island easy to recognise. */
const SIGNS = {
  caves: (k) => { k.add(new THREE.SphereGeometry(3, 18, 9, 0, 6.2832, 0, Math.PI / 2), '#8a7ab0', { p: [0, -0.2, -1.4], s: [1, 0.9, 0.8], low: '#4f3f7a' }).round(2.2, 2.4, 0.4, 0.9, '#1f1838', { p: [0, 1, 1], low: '#1f1838' }); for (const [x, c] of [[-0.6, '#8fe0e8'], [0.7, '#ffb0dc']]) k.add(new THREE.ConeGeometry(0.4, 1.4, 6), c, { p: [x, 3.4, -0.4], flat: true }); },
  mystery: (k) => { k.add(new THREE.TorusGeometry(1.4, 0.55, 8, 18, Math.PI * 1.4), '#9a5fd0', { p: [0, 4.4, -1], r: [0, 0, -0.65], low: '#5f3596' }).cyl(0.55, 0.55, 1.4, '#9a5fd0', { p: [0.15, 1.5, -1], seg: 12, low: '#5f3596' }).ball(0.7, '#9a5fd0', { p: [0.15, 0.4, -1], low: '#5f3596' }); },
  reef: (k) => { for (let n = 0; n < 4; n++) k.cyl(1.2 - (n + 1) * 0.15, 1.2 - n * 0.15, 1.4, n % 2 ? '#fff4e8' : '#f2385a', { p: [0, n * 1.4, -1], seg: 14, low: n % 2 ? '#d8c8c8' : '#b81f40' }); k.ball(0.7, '#fff0a0', { p: [0, 6.2, -1], low: '#ffc93a' }).add(new THREE.ConeGeometry(0.9, 1, 14), '#f2385a', { p: [0, 7.2, -1] }); },
  garden: (k) => { [[-1.6, 2.6, '#f2385a'], [0, 4.6, '#1f93b2'], [1.6, 3.4, '#ffc93a']].forEach(([x, h, c]) => k.round(1.3, h, 1.3, 0.2, c, { p: [x, 0, -1], low: '#5a3418' })); },
  palms: (k) => k.cyl(1.5, 1.7, 0.4, '#c98f52', { p: [0, 0, -1], seg: 12 }).ball(1.1, '#fff0cf', { p: [0, 1.2, -1], s: [1, 1.25, 1], low: '#cda766' }),
  jungle: (k) => k.cyl(1.9, 2.6, 2.6, '#c9804a', { p: [0, 0, -1.5], seg: 8, low: '#8a4f30' }).cyl(2, 1.9, 0.4, '#7dcf4a', { p: [0, 2.5, -1.5], seg: 9 }).round(1, 2.7, 0.2, 0.08, '#6fd0ee', { p: [0, 1.4, 0.75], r: [-0.25, 0, 0], low: '#ffffff' }),
  embers: (k) => k.cyl(1, 3.5, 5, '#b4503a', { p: [0, 0, -1.5], seg: 10, low: '#6a3a3a' }).cyl(0.85, 0.85, 0.12, '#ffb53a', { p: [0, 5, -1.5], seg: 10, low: '#ff6a2b' }).round(0.8, 3, 0.3, 0.1, '#ff7a2b', { p: [0.2, 3, 0.7], r: [-0.46, 0, 0], low: '#ffb53a' }),
  farm: (k) => { k.cyl(1.25, 1.9, 4.2, '#fff4dc', { p: [0, 0, -1.2], seg: 10, low: '#e0b888' }).add(new THREE.SphereGeometry(1.4, 12, 7, 0, 6.2832, 0, 1.6), '#d9503a', { p: [0, 4.1, -1.2], low: '#a8331f' }); for (let n = 0; n < 4; n++) k.group({ p: [0, 4.2, 0.45], r: [0, 0, 0.6 + n * 1.5708] }, () => k.box(0.16, 3.2, 0.12, '#8a5a33').round(0.8, 2.2, 0.1, 0.04, n % 2 ? '#f2385a' : '#ffffff', { p: [0.45, 2, 0], low: n % 2 ? '#c9203f' : '#e3d9d0' })); },
  candy: (k) => { k.cyl(2.3, 2.3, 1.4, '#ff9fc4', { p: [0, 0, -1], seg: 20, low: '#d9609a' }).cyl(1.55, 1.55, 1.2, '#fff4e6', { p: [0, 1.4, -1], seg: 20, low: '#f0cfc0' }); for (let n = 0; n < 10; n++) k.ball(0.32, '#ffffff', { p: [Math.cos(n * 0.628) * 2.2, 1.35, Math.sin(n * 0.628) * 2.2 - 1], seg: 8, rows: 6, low: '#f0e0e4' }); k.ball(0.45, '#f2385a', { p: [0, 2.9, -1], low: '#a5173a' }); for (const [s, c] of [[-1, '#2fb0e0'], [1, '#f2385a']]) { k.cyl(0.13, 0.13, 3.6, '#ffffff', { p: [s * 2.9, 0, -0.6], seg: 7 }); [[1.15, c], [0.8, '#ffffff'], [0.45, c]].forEach(([r, q], n) => k.cyl(r, r, 0.4 + n * 0.08, q, { centered: true, p: [s * 2.9, 4.4, -0.6], r: [Math.PI / 2, 0, 0], seg: 20, low: q })); } },
  town: (k) => { for (let n = 0; n < 8; n++) k.add(new THREE.ConeGeometry(2.6, 1.8, 3, 1, false, n * 0.7854, 0.7854), n % 2 ? '#ffffff' : '#f2385a', { p: [0, 3.6, -0.5], low: n % 2 ? '#e3d9d0' : '#c9203f' }); k.cyl(1.9, 1.9, 2.8, '#ffe3b0', { p: [0, 0, -0.5], seg: 12, low: '#e0a860' }).ball(0.35, '#ffd15a', { p: [0, 4.6, -0.5] }); },
  pines: (k) => k.add(new THREE.ConeGeometry(3.6, 5.6, 9), '#ffffff', { p: [0, 2.8, -1.5], flat: true, low: '#7fa9cc' }).add(new THREE.ConeGeometry(2.1, 3.4, 8), '#ffffff', { p: [2.6, 1.7, -1], flat: true, low: '#8fb8d8' }),
  crystals: (k) => { for (const [x, z, h, c, l] of [[0, -1.2, 5.6, '#8fe0e8', '#3a8fb8'], [1.7, -0.6, 4, '#c8a8f4', '#7a5fc0'], [-1.7, -0.7, 3.6, '#ffb0dc', '#b85f9a']]) k.add(new THREE.CylinderGeometry(h * 0.13, h * 0.17, h * 0.75, 6), c, { p: [x, h * 0.37, z], flat: true, low: l }).add(new THREE.ConeGeometry(h * 0.13, h * 0.28, 6), '#f4ecff', { p: [x, h * 0.88, z], flat: true, low: c }); },
  mushrooms: (k) => { for (const [x, z, s, c, l] of [[0, -1.2, 1.35, '#f2557a', '#a5307a'], [2.3, 0.2, 0.75, '#6f7fe0', '#4a4a9a']]) k.cyl(0.6 * s, 0.9 * s, 2.6 * s, '#fff0e0', { p: [x, 0, z], seg: 10 }).add(new THREE.SphereGeometry(2 * s, 16, 8, 0, 6.2832, 0, 1.6), c, { p: [x, 2.3 * s, z], s: [1, 0.8, 1], low: l }); },
  money: (k) => { for (let n = 0; n < 5; n++) k.cyl(1.75, 1.75, 0.62, n % 2 ? '#ffd86a' : '#ffc02e', { p: [(n % 2) * 0.16 - 1.1, n * 0.66, -0.9], seg: 24, low: '#c98a1c' }); for (let n = 0; n < 3; n++) k.cyl(1.35, 1.35, 0.6, n % 2 ? '#ffd86a' : '#ffc02e', { p: [2 + (n % 2) * 0.12, n * 0.64, 0.1], seg: 22, low: '#c98a1c' }); k.cyl(1.9, 1.9, 0.45, '#ffc93a', { centered: true, p: [-0.95, 5.1, -0.8], r: [Math.PI / 2, 0, 0], seg: 26, low: '#c98a1c' }).cyl(1.45, 1.45, 0.52, '#ffe08a', { centered: true, p: [-0.95, 5.1, -0.8], r: [Math.PI / 2, 0, 0], seg: 26, low: '#ffd15a' }).box(0.45, 1.7, 0.62, '#b87a1c', { centered: true, p: [-0.95, 5.1, -0.8], low: '#b87a1c' }); },
  measure: (k) => { k.group({ p: [0, 0, -0.9], r: [0, 0, 0.35] }, () => { k.box(1.7, 6.6, 0.45, '#ffd982', { low: '#f0b84a' }); for (let n = 1; n < 12; n++) k.box(n % 2 ? 0.55 : 0.95, 0.12, 0.08, '#5a3418', { p: [-0.55 + (n % 2 ? -0.02 : 0.18), n * 0.54, 0.25], low: '#5a3418' }); }); k.group({ p: [1.6, 0, -0.4], r: [0, 0, -0.32] }, () => k.cyl(0.6, 0.6, 4, '#f0602a', { seg: 6, low: '#ac3510' }).add(new THREE.ConeGeometry(0.6, 1.1, 6), '#f7d9a8', { p: [0, 4.55, 0], low: '#e0b070' }).add(new THREE.ConeGeometry(0.22, 0.42, 6), '#3a2115', { p: [0, 4.92, 0], low: '#3a2115' })); },
  weight: (k) => { k.cyl(0.28, 0.5, 5.2, '#a87445', { p: [0, 0, -0.8], seg: 8, low: '#6d4426' }).ball(0.42, '#ffd15a', { p: [0, 5.3, -0.8] }); k.group({ p: [0, 5, -0.8], r: [0, 0, 0.14] }, () => k.box(6.4, 0.32, 0.4, '#c98f52', { centered: true, low: '#8a5a33' })); for (const [s, y] of [[-1, 2.1], [1, 2.95]]) { k.cyl(0.05, 0.05, 2.4, '#6d4426', { p: [s * 3, y, -0.8], seg: 5 }).cyl(1.35, 0.8, 0.45, '#ffd15a', { p: [s * 3, y - 0.3, -0.8], seg: 18, low: '#c98a1c' }); } k.box(1.1, 1, 1, '#f2385a', { p: [-3, 2.2, -0.8], low: '#a5173a' }).cyl(0.35, 0.55, 0.7, '#5b6f80', { p: [3, 3.05, -0.8], seg: 12, low: '#33414f' }); },
  story: (k) => { for (const s of [-1, 1]) k.group({ p: [0, 1.5, -0.6], r: [0.75, 0, s * 0.22] }, () => k.round(3.2, 0.3, 4.4, 0.08, '#9a3f5f', { p: [s * 1.62, -0.2, 0], low: '#6a2440' }).round(3, 0.4, 4.1, 0.08, '#fff4d8', { p: [s * 1.55, 0.05, 0], low: '#e8d4a8' }).box(2, 0.06, 1.5, s < 0 ? '#8fd8f0' : '#ffc4dc', { p: [s * 1.6, 0.27, -0.8], low: s < 0 ? '#8fd8f0' : '#ffc4dc' }).box(2.2, 0.06, 0.2, '#b08a5a', { p: [s * 1.6, 0.27, 0.6] }).box(2.2, 0.06, 0.2, '#b08a5a', { p: [s * 1.6, 0.27, 1.2] })); k.add(new THREE.OctahedronGeometry(0.8), '#ffd84a', { p: [0, 5, -0.6], s: [0.8, 1.2, 0.5], flat: true, low: '#e0922a' }); },
  shapes: (k) => { k.round(2.4, 2.4, 2.4, 0.2, '#f08a5a', { p: [-0.9, 0, -1.4], low: '#b4532c' }).round(1.6, 1.6, 1.6, 0.15, '#5fc0d8', { p: [-0.9, 2.4, -1.4], r: [0, 0.5, 0], low: '#2f7f9a' }).add(new THREE.ConeGeometry(1.7, 3.2, 4), '#ffcf5a', { p: [1.9, 1.6, -0.8], r: [0, 0.4, 0], flat: true, low: '#c98f2a' }).ball(0.8, '#f27a96', { p: [0.9, 0.8, 0.8], low: '#b0405e' }); },
  crown: (k) => { k.cyl(2.2, 2.6, 1.2, '#e8dcc8', { p: [0, 0, -1], seg: 20, low: '#b8a890' }).cyl(2.25, 2.25, 0.2, '#ffd15a', { p: [0, 1.15, -1], seg: 20, low: '#c98a28' }).cyl(1.5, 1.5, 1.3, '#ffc02e', { p: [0, 1.4, -1], seg: 18, low: '#c9761a' }); for (let n = 0; n < 5; n++) { const a = (n / 5) * Math.PI * 2; k.add(new THREE.ConeGeometry(0.42, 1.3, 6), '#ffc02e', { p: [Math.cos(a) * 1.2, 3.3, Math.sin(a) * 1.2 - 1], low: '#c9761a', flat: true }).ball(0.22, n % 2 ? '#f2385a' : '#2ab0d8', { p: [Math.cos(a) * 1.2, 4, Math.sin(a) * 1.2 - 1], seg: 8, rows: 6 }); } },
  clock: (k) => { k.box(2.6, 4.4, 2.2, '#e6d0a8', { p: [0, 0, -1], low: '#c2a06c' }).add(new THREE.ConeGeometry(2.05, 2.2, 4), '#1f93b2', { p: [0, 5.5, -1], r: [0, Math.PI / 4, 0], low: '#11607a' }).cyl(1.15, 1.15, 0.22, '#ffd15a', { centered: true, p: [0, 3.1, 0.14], r: [Math.PI / 2, 0, 0], seg: 18, low: '#e0922a' }).cyl(0.95, 0.95, 0.26, '#fffaf0', { centered: true, p: [0, 3.1, 0.16], r: [Math.PI / 2, 0, 0], seg: 18, low: '#fffaf0' }).box(0.14, 0.65, 0.08, '#1f93b2', { p: [0, 3.1, 0.34] }).box(0.14, 0.45, 0.08, '#f0602a', { p: [0.16, 3.1, 0.36], r: [0, 0, -1.2] }); },
};

const REST = Math.PI - 0.75; // how the dragon stands on an island: half turned, so the child on its back can be seen
export class World {
  constructor() {
    const scene = (this.scene = new THREE.Scene()); scene.background = new THREE.Color('#7fd0f0'); this.time = { value: 0 }; scene.add(sea(this.time, LANDS[0].sea), new THREE.HemisphereLight('#d9efff', '#e8b874', 1.8));
    const sun = (this.sun = new THREE.DirectionalLight('#fff0cf', 2.4)); sun.position.set(-45, 80, 40); sun.castShadow = true; sun.shadow.mapSize.set(1536, 1536); Object.assign(sun.shadow.camera, { left: -80, right: 80, top: 80, bottom: -80, near: 5, far: 220 }); sun.shadow.normalBias = 0.12; scene.add(sun);
    this.fogged = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, color: '#8fa6bc' });
    const puff = new Kit(); for (const [x, y, z, r] of [[0, 0, 0, 1.7], [1.9, -0.2, 0.2, 1.3], [-1.9, -0.2, 0.1, 1.35], [0.8, 0.7, -0.4, 1.2]]) puff.ball(r, '#ffffff', { p: [x, y, z], s: [1, 0.7, 1], low: '#d3e2ee', seg: 12, rows: 8 }); const cloud = puff.geometry();
    this.isles = ALL.map((l, i) => {
      const g = new THREE.Group(), k = new Kit(), rng = makeRng(l.seed), c = l.ground; k.cyl(R, R * 1.12, 1.6, c.beach, { p: [0, -0.9, 0], seg: 26, low: c.wet }).cyl(R * 0.82, R * 0.9, 0.9, c.grass, { p: [0, 0.6, -0.3], seg: 22, low: c.deep }); k.group({ p: [0, TOP - 0.05, -1.4] }, () => SIGNS[l.sign ?? l.plants](k));
      const parts = [new THREE.Mesh(k.geometry(), paintTwoSided)], [a, b] = PLANTS[l.plants]();
      for (let n = 0; n < 7; n++) { const t = 0.35 + n * 0.72 + rng() * 0.25, m = new THREE.Mesh(n % 2 ? a : b, paintTwoSided); if (Math.sin(t) < -0.35) continue; m.position.set(Math.cos(t) * R * 0.66, TOP - 0.1, -Math.sin(t) * R * 0.62 - 0.4); m.rotation.y = rng() * 6; m.scale.setScalar(0.33 + rng() * 0.1); parts.push(m); }
      const clouds = [[-3.4, 3.4, 1.6], [3.3, 2.8, 2.4], [0, 5.4, 0]].map((p) => { const m = new THREE.Mesh(cloud, paint); m.position.set(...p); return m; });
      parts.forEach((m) => { m.castShadow = m.receiveShadow = true; }); g.add(...parts, ...clouds); g.scale.setScalar(BIG[i]); scene.add(g); return { g, parts, clouds, s: BIG[i] };
    });
    this.joins = []; this.zoom = 1; this.pan = V(0, 0, 0); this.close = false; this.view = null;
    this.wave = new THREE.Mesh(new Kit().add(new THREE.TorusGeometry(R * 1.2, 0.1, 5, 40).rotateX(Math.PI / 2), '#ffffff', { low: '#ffffff' }).geometry(), glow); scene.add(this.wave); this.at = 0; this.trip = null; this.p = V(0, 0, 0); this.yaw = REST;
  }
  /** Which islands are open, and where the dragon is. */
  /** Which islands are open. `only` keeps Shape Island and Challenge Island shut, for picking a trip with friends. */
  set(done, all, at, only = false) { this.at = at; this.trip = null; this.isles.forEach((x, i) => { x.open = all || (i >= SHAPES ? !only && done >= PER_ISLAND : i * PER_ISLAND <= done); x.parts.forEach((m) => { m.material = x.open ? paintTwoSided : this.fogged; }); x.clouds.forEach((m) => { m.visible = !x.open; }); }); this.laid = null; }
  isOpen(i) { return this.isles[i].open; }
  /** Everything the camera has to keep in view, between the title and the buttons. */
  frame(camera, w, h) {
    const wide = w > h; places(w, h).forEach((p, i) => this.isles[i].g.position.copy(p)); this.zoom = 1; this.pan.set(0, 0, 0); this.close = false; this.#bridges();
    const top = wide ? 60 : 92, bottom = wide ? 64 : 92, side = wide ? 26 : 10, dir = V(0, wide ? 1.15 : 2, 1).normalize(); camera.clearViewOffset(); const v = V(0, 0, 0), test = (D, shift) => {
      camera.position.copy(dir).multiplyScalar(D).add(V(0, 0, shift)); camera.lookAt(0, 0, shift); camera.updateMatrixWorld(); let x = 0, y0 = 1e9, y1 = -1e9;
      for (const { g, s } of this.isles) for (const [a, b, c] of [[-R, 0, 0], [R, 0, 0], [0, 7, -2], [0, -1, R + 3.4]]) { v.set(a * s, b * s, c * s).add(g.position).project(camera); x = Math.max(x, Math.abs(v.x) * w / 2); y0 = Math.min(y0, (1 - v.y) * h / 2); y1 = Math.max(y1, (1 - v.y) * h / 2); } return [x, y0, y1];
    };
    let D = 40; for (; D < 400; D += 2) { const [x, a, b] = test(D, 0); if (x < w / 2 - side && b - a < h - top - bottom) break; }
    const [, a, b] = test(D, 0); this.view = { D, dir, w, h, off: (a + b) / 2 - (top + h - bottom) / 2 }; this.look(camera);
  }
  /** Bridges for the islands as they lie now: rope close up, stepping stones from far. */
  #bridges() {
    const key = `${this.close}${this.isles.map((x) => +x.open).join('')}${this.isles[1].g.position.x}`; if (key === this.laid) return; this.laid = key;
    this.joins.forEach((m) => { m.removeFromParent(); m.geometry.dispose(); }); this.joins = this.isles.slice(1, LANDS.length).map((x, i) => { const m = bridge(this.close, this.isles[i].g.position, x.g.position, x.open); this.scene.add(m); return m; });
  }
  /** Points the camera at the part of the map that is in view. */
  look(camera) { const v = this.view; if (!v) return; camera.clearViewOffset(); camera.position.copy(v.dir).multiplyScalar(v.D / this.zoom).add(this.pan); camera.lookAt(this.pan); camera.setViewOffset(v.w, v.h, 0, v.off / this.zoom, v.w, v.h); camera.updateMatrixWorld(); }
  /** Zooms around a point of the sea, so that what is under the fingers stays there. Returns true when the names or bridges change. */
  zoomTo(z, at = null) {
    const was = this.zoom; this.zoom = clamp(z, 1, MOST); if (at) this.pan.lerp(at, 1 - was / this.zoom); this.#keep(); const close = this.zoom >= CLOSE;
    if (close === this.close) return false; this.close = close; this.#bridges(); return true;
  }
  /** Moves the view by what was dragged, but never off the islands. */
  move(by) { this.pan.add(by); this.#keep(); }
  #keep() {
    const ps = this.isles.map(({ g }) => g.position), f = 1 - 1 / this.zoom, x0 = Math.min(...ps.map((p) => p.x)), x1 = Math.max(...ps.map((p) => p.x)), z0 = Math.min(...ps.map((p) => p.z)), z1 = Math.max(...ps.map((p) => p.z));
    this.pan.x = clamp(this.pan.x, (x0 + x1) / 2 - ((x1 - x0) / 2 + R) * f, (x0 + x1) / 2 + ((x1 - x0) / 2 + R) * f); this.pan.z = clamp(this.pan.z, (z0 + z1) / 2 - ((z1 - z0) / 2 + R) * f, (z0 + z1) / 2 + ((z1 - z0) / 2 + R) * f);
  }
  /** Where on the sea a point of the screen is. */
  seaAt(camera, x, y) { const v = V((x / this.view.w) * 2 - 1, 1 - (y / this.view.h) * 2, 0.5).unproject(camera).sub(camera.position).normalize(); return camera.position.clone().addScaledVector(v, -camera.position.y / v.y).setY(0); }
  /** Where an island is on the screen: the middle, how wide it is, and where its label goes. */
  spots(camera, w, h) { return this.isles.map(({ g, s }) => { const p = (x, y, z) => { const v = V(x, y, z).add(g.position).project(camera); return [(v.x + 1) * w / 2, (1 - v.y) * h / 2]; }, [x, y] = p(0, 0.5 * s, 0), [r] = p(R * s, 0, 0), [, base] = p(0, 0, R * s); return { x, y, r: r - x, base }; }); }
  /** Resolves when the dragon has landed. */
  fly(to) { if (to === this.at) return Promise.resolve(); if (this.zoom > 1) this.follow = true; return new Promise((done) => { const d = this.isles[to].g.position.distanceTo(this.isles[this.at].g.position); this.trip = { from: this.at, to, t: 0, long: clamp(d / 13, 1.6, 3.6), done }; }); }
  update(dt, t, dragon, kid, riding) {
    this.time.value = t; const spotOf = (i) => V(0, TOP, 2.9).multiplyScalar(this.isles[i].s).add(this.isles[i].g.position), trip = this.trip; let up = 0;
    if (trip) {
      trip.t += dt / trip.long; const u = smooth(0, 1, trip.t), a = spotOf(trip.from), b = spotOf(trip.to); this.p.lerpVectors(a, b, u); up = Math.min(1, Math.sin(clamp(trip.t, 0, 1) * Math.PI) * 2.2); this.p.y += Math.sin(u * Math.PI) * 6.5;
      const want = trip.t > 0.88 ? REST : Math.atan2(-(b.x - a.x), -(b.z - a.z)); this.yaw += Math.atan2(Math.sin(want - this.yaw), Math.cos(want - this.yaw)) * (1 - Math.exp(-8 * dt));
      if (this.follow) { this.pan.lerp(this.p.clone().setY(0), 1 - Math.exp(-5 * dt)); this.#keep(); }
      if (trip.t >= 1) { this.at = trip.to; this.trip = null; this.follow = false; dragon.jump(); trip.done(); }
    } else { this.p.copy(spotOf(this.at)); this.yaw = damp(this.yaw, REST, 6, dt); }
    dragon.group.position.copy(this.p); dragon.group.rotation.set(up * -0.12, this.yaw, 0); dragon.flying = up; dragon.update(dt, t, { speed: 0, turn: 0 }); dragon.group.updateMatrixWorld(true);
    if (kid.group.visible) kid.update(dt, t, { ground: spot(this.p.clone().add(V(2.6, 0, 0.6)), Math.PI), seat: { p: dragon.seat.getWorldPosition(V(0, 0, 0)), q: dragon.seat.getWorldQuaternion(new THREE.Quaternion()) }, riding: riding || trip ? 'now' : false });
    const on = this.isles[this.trip?.to ?? this.at]; this.wave.position.copy(on.g.position).setY(0.15); this.wave.scale.setScalar(on.s * (1 + Math.sin(t * 2.5) * 0.03));
    this.isles.forEach(({ clouds }, i) => clouds.forEach((m, n) => { m.position.x += Math.sin(t * 0.6 + i + n * 2) * dt * 0.25; }));
  }
}

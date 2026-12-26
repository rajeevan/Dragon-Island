// The bow and arrow puzzle in the world: six targets under balloons, a bow over the child's head, and the arrow in between.
// Local axes are those of a stop: the dragon stands at the origin and -z is the way ahead.
import * as THREE from 'three';
import { Kit, paint } from './kit.js';
import { clamp, damp, smooth } from './util.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0), DEEP = -3, REACH = 1.45, FLIGHT = 0.42;
const COLORS = [['#f2385a', '#a5173a'], ['#ffc62e', '#e0851a'], ['#63b52f', '#34701a'], ['#2f9be0', '#1a559a'], ['#9a5fd0', '#5a32a8'], ['#f0602a', '#ac3510']];
const make = (fn) => { const k = new Kit(); fn(k); return k.mesh(paint); };

function target(n, [color, low]) {
  const g = new THREE.Group(), cv = document.createElement('canvas'); cv.width = cv.height = 256; const x = cv.getContext('2d');
  x.font = `${[190, 158, 116][String(n).length - 1]}px "Lilita One"`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#5a3418'; x.fillText(n, 128, 136);
  const map = new THREE.CanvasTexture(cv); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4;
  const face = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.5), new THREE.MeshBasicMaterial({ map, transparent: true })); face.position.z = 0.2;
  const disc = (r, z, c, d = c) => [r, r, 0.12, c, { centered: true, p: [0, 0, z], r: [Math.PI / 2, 0, 0], seg: 32, low: d }];
  g.add(make((k) => k.cyl(...disc(1.12, 0, color, low)).cyl(...disc(0.98, 0.04, '#ffffff')).cyl(...disc(0.86, 0.08, color, low)).cyl(...disc(0.74, 0.12, '#fff4d8', '#fbe9bd'))), face);
  g.add(make((k) => k.cyl(0.03, 0.03, 0.5, '#5a3418', { p: [0, 1.05, 0], seg: 5 }).ball(0.42, color, { p: [0, 1.85, 0], s: [1, 1.15, 1], low, seg: 16, rows: 12 }).ball(0.09, '#ffffff', { p: [-0.16, 2.05, 0.33], low: '#ffffff', seg: 6, rows: 5 })));
  g.userData = { n, free: () => { map.dispose(); g.traverse((m) => { m.geometry?.dispose(); }); face.material.dispose(); } }; return g;
}

export class Archery {
  constructor() {
    this.group = new THREE.Group(); this.group.visible = false; this.targets = []; this.on = false; this.pull = 0; this.at = V(0, 6, DEEP);
    this.bow = new THREE.Group(); this.bow.add(make((k) => { k.add(new THREE.TorusGeometry(1.15, 0.085, 8, 26, Math.PI), '#a8602a', { s: [1, 0.55, 1], low: '#7d4420' }).cyl(0.13, 0.13, 0.5, '#f2385a', { centered: true, p: [0, 0.63, 0], r: [0, 0, Math.PI / 2], low: '#a5173a', seg: 10 }); for (const s of [-1, 1]) k.ball(0.12, '#ffd15a', { p: [s * 1.15, 0, 0], low: '#e0a12a', seg: 8, rows: 6 }); }));
    this.string = [-1, 1].map(() => { const m = make((k) => k.cyl(0.028, 0.028, 1, '#fff4d8', { low: '#fff4d8', seg: 5 })); this.bow.add(m); return m; });
    const arrow = () => make((k) => { k.cyl(0.05, 0.05, 1.5, '#c98f52', { seg: 7 }).add(new THREE.ConeGeometry(0.16, 0.38, 8), '#8fa0b5', { p: [0, 1.65, 0], low: '#5f7088' }); for (const r of [0, Math.PI / 2]) k.box(0.36, 0.36, 0.03, '#f2385a', { p: [0, 0.02, 0], r: [0, r, 0], taper: 0.4, low: '#a5173a' }); });
    this.ready = arrow(); this.bow.add(this.ready); this.shot = arrow(); this.shot.visible = false;
    this.dots = Array.from({ length: 9 }, () => { const m = make((k) => k.ball(0.09, '#ffffff', { low: '#ffffff', seg: 8, rows: 6 })); m.castShadow = false; this.group.add(m); return m; });
    this.group.add(this.bow, this.shot);
  }
  /** Puts up the targets. On a wide screen the dragon stands aside, so they can hang lower. */
  set(numbers, wide) {
    this.clear(); const low = wide ? 4.9 : 6.3;
    this.targets = numbers.map((n, i) => { const g = target(n, COLORS[i]); Object.assign(g.userData, { home: V((i % 3 - 1) * 2.75, low + (i < 3 ? 3.45 : 0), DEEP), rise: -i * 0.12, gone: 0, hit: false, glow: false, turn: 0 }); this.group.add(g); return g; });
    this.on = this.group.visible = true; this.leaving = this.flying = null; this.aiming = false; this.at.set(0, low + 1.5, DEEP); this.pose(0);
  }
  clear() { for (const g of this.targets) { g.userData.free(); g.removeFromParent(); } this.targets = []; this.on = this.group.visible = false; this.aiming = false; this.flying = null; this.shot.visible = false; }
  /** Everything floats away. */
  leave() { this.leaving = 0; this.aiming = false; for (const g of this.targets) g.userData.glow = false; }
  /** All targets come back. */
  again() { for (const { userData: u } of this.targets) if (u.hit) Object.assign(u, { hit: false, gone: 0, rise: 0 }); }
  glow(list) { this.targets.forEach((g, i) => { g.userData.glow = !!list?.includes(i); }); }
  /** Where a ray from the camera meets the targets. */
  aim(ray) { const o = this.group.worldToLocal(ray.origin.clone()), d = ray.direction.clone().transformDirection(this.group.matrixWorld.clone().invert()), t = (DEEP - o.z) / d.z; if (t > 0) this.at.copy(o).addScaledVector(d, t).setX(clamp(this.at.x, -7, 7)).setY(Math.max(3.4, this.at.y)); }
  get busy() { return !!this.flying || this.leaving != null; }
  /** Lets the arrow go. Resolves to the place of the target it hits, or -1. Close by is good enough. */
  shoot(i) {
    if (i === undefined) { let best = REACH; i = -1; this.targets.forEach((g, k) => { const far = g.userData.hit ? 9 : g.position.distanceTo(this.at); if (far < best) { best = far; i = k; } }); }
    if (i >= 0) this.at.copy(this.targets[i].position); this.aiming = false; this.pull = 0;
    return new Promise((done) => { this.flying = { i, t: 0, from: this.bow.position.clone(), to: i >= 0 ? this.at : this.at.clone().add(V(0, 1.5, -5)), done }; });
  }
  pose(t) {
    for (const [i, g] of this.targets.entries()) {
      const u = g.userData, up = smooth(0, 0.7, u.rise), out = this.leaving ?? 0;
      g.position.set(u.home.x + Math.sin(t * 0.9 + i * 1.7) * 0.16, u.home.y + Math.sin(t * 1.3 + i * 2.1) * 0.14 - (1 - up) * 9 - u.gone * u.gone * 11 + out * out * 9, u.home.z);
      g.rotation.set(0, 0, Math.sin(t * 1.1 + i) * 0.05 + u.gone * 2.2); g.scale.setScalar(1 + (u.glow ? 0.09 + Math.sin(t * 6) * 0.07 : 0)); g.visible = u.gone < 1 && up > 0;
      g.children[2].visible = !u.hit;
    }
    const { bow, at } = this, far = this.pull * 0.75; bow.rotation.z = -Math.atan2(at.x - bow.position.x, at.y - bow.position.y); this.ready.visible = !this.flying; this.ready.position.y = -far;
    this.string.forEach((m, i) => { const s = i ? 1 : -1; m.position.set(s * 1.15, 0, 0); m.rotation.z = Math.atan2(s * 1.15, -far); m.scale.y = Math.hypot(1.15, far); });
    this.dots.forEach((m, i) => { m.visible = this.aiming; m.position.lerpVectors(bow.position, at, 0.24 + i * 0.075); });
  }
  update(dt, t, hands) {
    if (!this.on) return; this.bow.position.copy(hands); this.pull = damp(this.pull, this.aiming ? 1 : 0, 12, dt); if (this.leaving != null) this.leaving += dt;
    for (const { userData: u } of this.targets) { u.rise = Math.min(1, u.rise + dt); if (u.hit) u.gone = Math.min(1, u.gone + dt * 0.9); }
    const f = this.flying;
    if (f) {
      f.t += dt / FLIGHT; const k = Math.min(1, f.t), dir = f.to.clone().sub(f.from).normalize(); this.shot.visible = true; this.shot.quaternion.setFromUnitVectors(UP, dir); this.shot.position.lerpVectors(f.from, f.to, k).addScaledVector(dir, -1.5 * k);
      if (f.t >= 1) { this.flying = null; this.shot.visible = false; if (f.i >= 0) this.targets[f.i].userData.hit = true; f.done(f.i); }
    }
    this.pose(t);
  }
  /** The middle of a target in the world. */
  spot(i) { return this.group.localToWorld(this.targets[i].position.clone()); }
}

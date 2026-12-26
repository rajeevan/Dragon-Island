// The child who walks beside the dragon and rides it. Faces -z and stands on the ground, like the dragon.
import * as THREE from 'three';
import { Kit, paint, paintTwoSided } from './kit.js';
import { DYES, HAIRS, KID_WEAR, SKINS } from './clothes.js';
import { clamp } from './util.js';

const INK = '#3a2115', CREAM = '#fff0cf', JEANS = ['#3f6fae', '#28497a'];

export class Kid {
  constructor() {
    this.group = new THREE.Group(); this.group.rotation.order = 'YXZ'; this.ride = 0; this.hop = 0; this.blink = 2; this.now = '';
    this.body = new THREE.Group(); this.group.add(this.body);
  }
  /** Draws the child again when anything in the outfit changed. */
  dress(o) {
    const key = ['look', 'skin', 'hair', 'top', 'dye', 'cap', 'back'].map((s) => o[s]).join(); if (key === this.now) return; this.now = key;
    this.group.traverse((m) => m.geometry?.dispose()); this.body.clear();
    const skin = SKINS[o.skin], hair = HAIRS[o.hair], dye = DYES[o.dye], top = o.top, suit = top === 'space' ? ['#f4f7fb', '#b8c4d4'] : top === 'dino' ? ['#7bbf35', '#3f7f1f'] : null;
    const part = (to, p, fn, mat = paint) => { const g = new THREE.Group(), k = new Kit(); g.position.set(...p); fn(k); g.add(k.mesh(mat)); to.add(g); return g; };
    const leg = suit ?? (top === 'dress' ? skin : top === 'dungarees' ? dye : JEANS), shoe = suit ? suit : ['#ffffff', '#c9b79a'];
    this.legs = [-1, 1].map((s) => part(this.body, [s * 0.17, 0.62, 0], (k) => k.cyl(0.15, 0.14, 0.5, leg[0], { p: [0, -0.5, 0], low: leg[1], seg: 10 }).ball(0.19, shoe[0], { p: [0, -0.5, -0.07], s: [0.9, 0.65, 1.35], low: shoe[1], seg: 12, rows: 8 })));
    const main = suit ?? (top === 'dungarees' ? [CREAM, '#e3cfa0'] : dye);
    this.torso = part(this.body, [0, 0, 0], (k) => {
      if (top === 'dress') k.add(new THREE.CylinderGeometry(0.27, 0.58, 0.72, 18), main[0], { p: [0, 0.82, 0], low: main[1] }).add(new THREE.TorusGeometry(0.575, 0.045, 6, 22).rotateX(Math.PI / 2), CREAM, { p: [0, 0.48, 0] });
      k.ball(0.38, main[0], { p: [0, 0.98, 0], s: [1, 1.15, 0.82], low: main[1], seg: 18, rows: 12 });
      if (top !== 'dress') k.ball(0.34, leg[0], { p: [0, 0.68, 0], s: [1.05, 0.62, 0.86], low: leg[1], seg: 16, rows: 10 });
      if (top === 'stripes') for (const [y, r] of [[0.86, 0.385], [1.04, 0.38], [1.2, 0.315]]) k.add(new THREE.TorusGeometry(r, 0.04, 6, 22).rotateX(Math.PI / 2), '#ffffff', { p: [0, y, 0], s: [1, 1, 0.83], low: '#ffffff' });
      if (top === 'dungarees') { k.round(0.44, 0.4, 0.1, 0.05, dye[0], { p: [0, 0.98, -0.3], low: dye[1] }); for (const s of [-1, 1]) k.round(0.1, 0.46, 0.56, 0.04, dye[0], { p: [s * 0.2, 1.15, 0], low: dye[1] }).ball(0.05, '#ffd15a', { p: [s * 0.16, 1.12, -0.36], seg: 8, rows: 6 }); }
      if (top === 'space') { k.round(0.34, 0.24, 0.1, 0.04, dye[0], { p: [0, 1.05, -0.31], low: dye[1] }).add(new THREE.TorusGeometry(0.31, 0.07, 8, 20).rotateX(Math.PI / 2), dye[0], { p: [0, 1.34, 0], low: dye[1] }); for (const [x, c] of [[-0.09, '#ffd54a'], [0.09, '#63b52f']]) k.ball(0.04, c, { p: [x, 1.06, -0.38], seg: 6, rows: 5, low: c }); }
      if (top === 'dino') { k.ball(0.28, CREAM, { p: [0, 0.94, -0.13], s: [0.95, 1.25, 0.82], low: '#f3d391', seg: 14, rows: 10 }); for (let i = 0; i < 4; i++) k.ball(0.2 - i * 0.04, suit[0], { p: [0, 0.6 + i * 0.02, 0.34 + i * 0.17], low: suit[1], seg: 10, rows: 7 }); for (const y of [0.85, 1.12]) k.add(new THREE.ConeGeometry(0.11, 0.24, 4), '#f0602a', { p: [0, y, 0.36], r: [1.2, 0, 0] }); }
    });
    this.arms = [-1, 1].map((s) => part(this.body, [s * 0.36, 1.2, 0], (k) => k.ball(0.14, main[0], { p: [s * 0.03, -0.08, 0], s: [1, 1.25, 1], low: main[1], seg: 10, rows: 8 }).cyl(0.085, 0.08, 0.36, suit ? main[0] : skin[0], { p: [s * 0.07, -0.46, 0], r: [0, 0, s * 0.12], low: suit ? main[1] : skin[1], seg: 8 }).ball(0.12, top === 'space' ? dye[0] : skin[0], { p: [s * 0.09, -0.5, 0], low: top === 'space' ? dye[1] : skin[1], seg: 10, rows: 7 })));
    const hat = KID_WEAR[o.cap], hood = top === 'dino' && !hat?.hides;
    this.head = part(this.body, [0, 1.72, 0], (k) => {
      k.ball(0.52, skin[0], { s: [1, 0.96, 0.94], low: skin[0], seg: 22, rows: 16 }).ball(0.075, skin[1], { p: [0, -0.08, -0.5], low: skin[1], seg: 8, rows: 6 });
      for (const s of [-1, 1]) k.ball(0.12, skin[0], { p: [s * 0.51, -0.04, 0], s: [0.6, 1, 0.8], low: skin[1], seg: 8, rows: 6 }).ball(0.1, '#ff9a90', { p: [s * 0.32, -0.15, -0.38], s: [1, 0.65, 0.4], r: [0, s * 0.6, 0], low: '#ff9a90', seg: 8, rows: 6 });
      k.add(new THREE.TorusGeometry(0.13, 0.025, 6, 12, Math.PI), INK, { p: [0, -0.18, -0.475], r: [-0.25, 0, Math.PI], low: INK });
      const [h, low] = hair, tuck = hat?.hides || hood ? 0.19 : 0, cap = new THREE.SphereGeometry(0.565, 22, 12, 0, 6.2832, 0, 1.75);
      k.add(cap, h, { p: [0, 0.02, 0.05], r: [0.42, 0, 0], s: [1, hat?.hides ? 0.9 : 1, 1], low });
      if (o.look === 'girl') { for (const s of [-1, 1]) { k.ball(0.09, dye[0], { p: [s * 0.55, 0, 0.16], low: dye[1], seg: 8, rows: 6 }); [[0.67, -0.1, 0.17], [0.73, -0.3, 0.14], [0.7, -0.48, 0.1]].forEach(([x, y, r], i) => k.ball(r, h, { p: [s * x, y, 0.18], s: [1, 1.2, 1], low, seg: 10, rows: 8 })); } for (const [x, y] of [[-0.26, 0.3], [0, 0.36], [0.26, 0.3]]) k.ball(0.17, h, { p: [x, y - tuck, -0.36], s: [1.1, 0.6, 0.6], low, seg: 10, rows: 7 }); }
      else { for (const [x, y, z, r] of [[-0.3, 0.33, -0.3, 0.5], [-0.05, 0.42, -0.34, 0.2], [0.22, 0.37, -0.33, -0.2]]) k.ball(0.18, h, { p: [x, y - tuck, z - tuck * 0.25], s: [1.25, 0.6, 0.75], r: [0, 0, r], low, seg: 10, rows: 7 }); if (!hat?.hides && !hood) for (const [x, y, z, a] of [[0.05, 0.62, 0, 0.3], [-0.16, 0.58, 0.05, -0.4], [0.2, 0.56, 0.1, 0.7]]) k.add(new THREE.ConeGeometry(0.12, 0.28, 7), h, { p: [x, y, z], r: [0.2, 0, -a], low }); }
      if (hood) { k.add(new THREE.SphereGeometry(0.64, 20, 12, 0, 6.2832, 0, 1.72), suit[0], { p: [0, 0.02, 0.08], r: [0.5, 0, 0], low: suit[1] }); for (const [y, z] of [[0.7, 0], [0.55, 0.42], [0.2, 0.66]]) k.add(new THREE.ConeGeometry(0.13, 0.28, 4), '#f0602a', { p: [0, y, z], r: [z * 1.7, 0, 0] }); for (const s of [-1, 1]) k.ball(0.11, '#ffffff', { p: [s * 0.27, 0.6, -0.2], seg: 8, rows: 6, low: '#ffffff' }).ball(0.055, INK, { p: [s * 0.28, 0.62, -0.29], seg: 6, rows: 5, low: INK }); }
    });
    this.eyes = [-1, 1].map((s) => part(this.head, [s * 0.19, 0.03, -0.455], (k) => k.ball(0.085, INK, { s: [0.85, 1.2, 0.5], low: INK, seg: 10, rows: 8 }).ball(0.03, '#ffffff', { p: [0.025, 0.04, -0.045], low: '#ffffff', seg: 6, rows: 5 })));
    for (const id of [o.cap, o.back]) { const w = KID_WEAR[id]; if (w) part(w.on === 'head' ? this.head : this.body, [0, 0, 0], (k) => w.build(k, dye), paintTwoSided); }
  }
  jump() { if (this.hop <= 0) this.hop = 1; }
  /** `ground` and `seat` are places in the world with a turn; `riding` moves the child from one to the other in a leap. */
  update(dt, t, { speed = 0, ground, seat, riding, aims = 0 }) {
    this.ride = riding === 'now' ? 1 : clamp(this.ride + (riding ? dt : -dt) * 1.7, 0, 1); const r = this.ride, walk = clamp(speed / 6, 0, 1) * (1 - r), step = t * 11;
    this.hop = Math.max(0, this.hop - dt * 1.7); const jump = this.hop > 0 ? Math.abs(Math.sin(this.hop * Math.PI * 2)) * 0.55 : 0, cheer = Math.max(jump * 1.6, aims * 0.8, Math.sin(r * Math.PI));
    this.group.position.lerpVectors(ground.p, seat.p, r); this.group.position.y += Math.sin(r * Math.PI) * 1.3 + jump * (1 - r) + jump * 0.25 * r;
    this.group.quaternion.slerpQuaternions(ground.q, seat.q, r);
    this.body.position.y = -0.62 * r + Math.abs(Math.sin(step)) * 0.08 * walk; this.body.rotation.z = Math.sin(step) * 0.05 * walk;
    this.legs.forEach((l, i) => { const s = i ? 1 : -1; l.rotation.set(Math.sin(step + i * Math.PI) * 0.75 * walk + r * 1.15, 0, s * r * 0.75); });
    this.arms.forEach((a, i) => { const s = i ? 1 : -1; a.rotation.set(-Math.sin(step + i * Math.PI) * 0.7 * walk + r * 1.1 * (1 - cheer), 0, s * (0.12 + cheer * 2.5) + Math.sin(t * 2.2) * 0.03 * s); });
    this.head.rotation.set(Math.sin(t * 2 + 2) * 0.025, Math.sin(t * 0.8 + 1) * 0.1 * (1 - walk), Math.sin(t * 1.1) * 0.03);
    this.blink -= dt; if (this.blink < -0.12) this.blink = 1.8 + Math.random() * 3; const lid = this.blink < 0 ? 0.15 : 1; this.eyes.forEach((e) => { e.scale.y = lid; });
  }
}
/** Turns a place and an angle into what `update` needs. */
export const spot = (p, yaw) => ({ p, q: new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw) });

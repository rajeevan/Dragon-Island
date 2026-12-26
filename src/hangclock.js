// The clock of Clock Island: it hangs from a lamp post beside the dragon and sways a little in the wind. The hands turn on when time passes.
import * as THREE from 'three';
import { addMinutes, minuteOf } from './clock.js';
import { Kit, paint } from './kit.js';
import { damp } from './util.js';

const R = 1.9, PX = 640, BRASS = '#e2a83a', LOW = '#a86a1c', WOOD = '#a87445', DARK = '#6d4426', HOUR = '#f0602a', MINUTE = '#1f93b2';
const TOP = 6.95, DROP = 0.75; // the height of the hook, and the length of the chain
const calm = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');
const angle = (deg) => ((deg - 90) * Math.PI) / 180;

export class HangingClock {
  constructor() {
    this.group = new THREE.Group(); this.group.visible = false; this.grow = 0; this.gust = 0; this.hour = this.minute = 0;
    const post = new Kit(), x = R + 0.75; // The post stands behind the child, with an arm that carries the clock.
    post.cyl(0.42, 0.55, 0.35, DARK, { p: [x, -0.05, 0], seg: 12, low: DARK }).cyl(0.17, 0.21, TOP + 0.35, WOOD, { p: [x, 0, 0], seg: 10, low: DARK }).ball(0.27, BRASS, { p: [x, TOP + 0.5, 0], low: LOW, seg: 14, rows: 10 });
    post.box(x + 0.6, 0.24, 0.24, WOOD, { p: [x / 2 - 0.15, TOP, 0], centered: true, low: DARK }).ball(0.19, BRASS, { p: [-0.5, TOP, 0], low: LOW, seg: 12, rows: 8 }).cyl(0.08, 0.08, 1.6, WOOD, { p: [x - 0.52, TOP - 0.55, 0], r: [0, 0, -0.78], centered: true, seg: 7, low: DARK });
    this.group.add(post.mesh(paint));
    this.swing = new THREE.Group(); this.swing.position.set(0, TOP - 0.12, 0); this.group.add(this.swing);
    const body = new Kit(), y = -DROP - R;
    for (let i = 0; i < 3; i++) body.add(new THREE.TorusGeometry(0.13, 0.04, 6, 14), BRASS, { p: [0, -0.12 - i * 0.2, 0], r: [0, i % 2 ? Math.PI / 2 : 0, 0], low: LOW });
    body.add(new THREE.CylinderGeometry(R, R * 0.96, 0.36, 48).rotateX(Math.PI / 2), BRASS, { p: [0, y, 0], low: LOW }).add(new THREE.TorusGeometry(R, 0.15, 10, 48), BRASS, { p: [0, y, 0.18], low: LOW });
    for (const s of [-1, 1]) body.ball(0.34, BRASS, { p: [s * 0.95, y + R * 0.98, 0], s: [1, 0.85, 1], low: LOW, seg: 14, rows: 10 });
    this.swing.add(body.mesh(paint));
    this.canvas = document.createElement('canvas'); this.canvas.width = this.canvas.height = PX; this.texture = new THREE.CanvasTexture(this.canvas); this.texture.colorSpace = THREE.SRGBColorSpace; this.texture.anisotropy = 8;
    this.dial = new THREE.Group(); this.dial.position.set(0, y, 0.2); this.swing.add(this.dial); this.dial.add(new THREE.Mesh(new THREE.CircleGeometry(R, 56), new THREE.MeshBasicMaterial({ map: this.texture })));
    const flat = {}, hand = (len, wide, color, z) => { const m = new THREE.Mesh(new THREE.CapsuleGeometry(wide, len, 4, 10).translate(0, len / 2 - 0.08, 0).scale(1, 1, 0.4), (flat[color] = new THREE.MeshBasicMaterial({ color }))); m.position.z = z; this.dial.add(m); return m; };
    this.hands = [hand(R * 0.46, 0.105, HOUR, 0.07), hand(R * 0.68, 0.07, MINUTE, 0.13)]; const cap = new Kit(); cap.ball(0.15, '#5a3418', { p: [0, 0, 0.17], s: [1, 1, 0.5], seg: 14, rows: 8 }); this.dial.add(cap.mesh(paint));
  }
  /** Shows a time. `labels`: the minutes around the edge. `target`: where the hands will be after `add` minutes. `solved`: the time has passed. */
  set(mins, { add = 0, labels = false, target = false, solved = false } = {}) {
    if (solved && !this.solved) this.gust = 1;
    const fresh = !this.on; Object.assign(this, { on: true, solved, want: mins + (solved ? add : 0) }); if (fresh) { this.now = this.want; } this.#face(mins, target && !solved ? add : 0, labels);
  }
  hide() { this.on = false; }
  #face(mins, add, labels) {
    const x = this.canvas.getContext('2d'), c = PX / 2, r = c * 0.915, at = (k, deg) => [c + Math.cos(angle(deg)) * r * k, c + Math.sin(angle(deg)) * r * k];
    x.setLineDash([]); x.fillStyle = '#fffaf0'; x.fillRect(0, 0, PX, PX); x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineCap = 'round';
    const hDeg = (addMinutes(mins, 0) / 60) * 30, mDeg = minuteOf(mins) * 6, line = (k, deg, wide, color) => { x.strokeStyle = color; x.lineWidth = wide; x.beginPath(); x.moveTo(c, c); x.lineTo(...at(k, deg)); x.stroke(); };
    if (add) { // The part of the dial that the hand still has to cross, and where both hands end up.
      const long = add >= 60, from = long ? hDeg : mDeg, sweep = long ? add / 2 : add * 6, end = addMinutes(mins, add);
      x.fillStyle = long ? 'rgba(240,96,42,.25)' : 'rgba(31,147,178,.24)'; x.beginPath(); x.moveTo(c, c); x.arc(c, c, r * (long ? 0.55 : 0.78), angle(from), angle(from + sweep)); x.fill();
      x.setLineDash([13, 21]); x.globalAlpha = 0.6; line(0.5, (end / 60) * 30, 19, HOUR); line(0.72, minuteOf(end) * 6, 13, MINUTE); x.globalAlpha = 1; x.setLineDash([]);
    }
    const edge = labels ? 0.86 : 0.96, num = labels ? 0.67 : 0.76;
    for (let i = 0; i < 60; i++) { const big = i % 5 === 0; x.strokeStyle = big ? '#5a3418' : '#cda766'; x.lineWidth = big ? 9 : 4; x.beginPath(); x.moveTo(...at(edge - (big ? 0.075 : 0.035), i * 6)); x.lineTo(...at(edge, i * 6)); x.stroke(); }
    for (let n = 1; n <= 12; n++) { x.fillStyle = '#5a3418'; x.font = `${labels ? 66 : 76}px "Lilita One", sans-serif`; x.fillText(n, ...at(num, n * 30)); if (labels) { x.fillStyle = '#11607a'; x.font = '34px "Lilita One", sans-serif'; x.fillText(n === 12 ? '00' : n * 5, ...at(0.935, n * 30)); } }
    this.texture.needsUpdate = true;
  }
  update(dt, t) {
    this.grow = damp(this.grow, this.on ? 1 : 0, this.on ? 7 : 14, dt); this.group.visible = this.grow > 0.02; if (!this.group.visible) return;
    this.group.scale.setScalar(this.grow * (this.size ?? 1)); this.gust = Math.max(0, this.gust - dt * 0.45); this.now = damp(this.now, this.want, 3.2, dt);
    this.hands[0].rotation.z = (-this.now / 720) * Math.PI * 2; this.hands[1].rotation.z = (-this.now / 60) * Math.PI * 2;
    // Two slow waves that never line up feel like wind. It stays small enough to read the time.
    const wind = calm?.matches ? 0 : 1 + this.gust * 1.6; this.swing.rotation.z = (Math.sin(t * 1.25) * 0.045 + Math.sin(t * 2.07 + 1) * 0.018) * wind; this.swing.rotation.y = Math.sin(t * 0.83 + 2) * 0.1 * wind; this.swing.rotation.x = Math.sin(t * 1.6) * 0.02 * wind;
  }
}

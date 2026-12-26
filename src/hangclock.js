// What hangs from a lamp post beside the dragon and sways a little in the wind: the clock of Clock Island, whose hands turn on when time passes, and a board with pictures.
import * as THREE from 'three';
import { addMinutes, minuteOf } from './clock.js';
import { Kit, paint } from './kit.js';
import { HIGH, WIDE, draw } from './pictures.js';
import { clamp, damp } from './util.js';

const R = 1.9, PX = 768, BRASS = '#e2a83a', LOW = '#a86a1c', WOOD = '#a87445', DARK = '#6d4426', HOUR = '#f0602a', MINUTE = '#1f93b2';
const TOP = 6.4, DROP = 0.5; // the height of the hook, and the length of the chain
const calm = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');
const angle = (deg) => ((deg - 90) * Math.PI) / 180;

/** Something that hangs from a lamp post beside the dragon and sways a little in the wind. */
class Hanging {
  constructor(w, h) {
    this.group = new THREE.Group(); this.group.visible = false; this.grow = 0; this.gust = 0;
    const post = new Kit(), x = R + 0.4; // The post stands behind the child, with an arm that carries it.
    post.cyl(0.42, 0.55, 0.35, DARK, { p: [x, -0.05, 0], seg: 12, low: DARK }).cyl(0.17, 0.21, TOP + 0.35, WOOD, { p: [x, 0, 0], seg: 10, low: DARK }).ball(0.27, BRASS, { p: [x, TOP + 0.5, 0], low: LOW, seg: 14, rows: 10 });
    post.box(x + 0.6, 0.24, 0.24, WOOD, { p: [x / 2 - 0.15, TOP, 0], centered: true, low: DARK }).ball(0.19, BRASS, { p: [-0.5, TOP, 0], low: LOW, seg: 12, rows: 8 }).cyl(0.07, 0.07, 1.2, WOOD, { p: [x - 0.42, TOP - 0.5, 0], r: [0, 0, -0.78], centered: true, seg: 7, low: DARK });
    this.group.add(post.mesh(paint)); this.swing = new THREE.Group(); this.swing.position.set(0, TOP - 0.12, 0); this.group.add(this.swing);
    this.canvas = document.createElement('canvas'); this.canvas.width = w; this.canvas.height = h; this.texture = new THREE.CanvasTexture(this.canvas); this.texture.colorSpace = THREE.SRGBColorSpace; this.texture.anisotropy = 8;
  }
  hide() { this.on = false; }
  /** Grows or shrinks, and sways. Returns whether there is anything to see. */
  sway(dt, t) {
    this.grow = damp(this.grow, this.on ? 1 : 0, this.on ? 7 : 14, dt); this.group.visible = this.grow > 0.02; if (!this.group.visible) return false;
    this.group.scale.setScalar(this.grow * (this.size ?? 1)); this.gust = Math.max(0, this.gust - dt * 0.45);
    // Two slow waves that never line up feel like wind. It stays small enough to read what is on it.
    const wind = (calm?.matches ? 0 : 1 + this.gust * 1.6) * (this.light ?? 1); this.swing.rotation.z = (Math.sin(t * 1.25) * 0.045 + Math.sin(t * 2.07 + 1) * 0.018) * wind; this.swing.rotation.y = Math.sin(t * 0.83 + 2) * 0.1 * wind; this.swing.rotation.x = Math.sin(t * 1.6) * 0.02 * wind; return true;
  }
}

export class HangingClock extends Hanging {
  constructor() {
    super(PX, PX); this.hour = this.minute = 0;
    const body = new Kit(), y = -DROP - R;
    for (let i = 0; i < 2; i++) body.add(new THREE.TorusGeometry(0.13, 0.04, 6, 14), BRASS, { p: [0, -0.12 - i * 0.2, 0], r: [0, i % 2 ? Math.PI / 2 : 0, 0], low: LOW });
    body.add(new THREE.CylinderGeometry(R, R * 0.96, 0.36, 48).rotateX(Math.PI / 2), BRASS, { p: [0, y, 0], low: LOW }).add(new THREE.TorusGeometry(R, 0.15, 10, 48), BRASS, { p: [0, y, 0.18], low: LOW });
    for (const s of [-1, 1]) body.ball(0.34, BRASS, { p: [s * 0.95, y + R * 0.98, 0], s: [1, 0.85, 1], low: LOW, seg: 14, rows: 10 });
    this.swing.add(body.mesh(paint));
    this.dial = new THREE.Group(); this.dial.position.set(0, y, 0.2); this.swing.add(this.dial); this.dial.add(new THREE.Mesh(new THREE.CircleGeometry(R, 56), new THREE.MeshBasicMaterial({ map: this.texture })));
    const flat = {}, hand = (len, wide, color, z) => { const m = new THREE.Mesh(new THREE.CapsuleGeometry(wide, len, 4, 10).translate(0, len / 2 - 0.08, 0).scale(1, 1, 0.4), (flat[color] = new THREE.MeshBasicMaterial({ color }))); m.position.z = z; this.dial.add(m); return m; };
    this.hands = [hand(R * 0.42, 0.12, HOUR, 0.07), hand(R * 0.64, 0.08, MINUTE, 0.13)]; const cap = new Kit(); cap.ball(0.15, '#5a3418', { p: [0, 0, 0.17], s: [1, 1, 0.5], seg: 14, rows: 8 }); this.dial.add(cap.mesh(paint));
  }
  /** Shows a time. `labels`: the minutes around the edge. `target`: where the hands will be after `add` minutes. `solved`: the time has passed. */
  set(mins, { add = 0, labels = false, target = false, solved = false } = {}) {
    if (solved && !this.solved) this.gust = 1;
    const fresh = !this.on; Object.assign(this, { on: true, solved, want: mins + (solved ? add : 0) }); if (fresh) { this.now = this.want; } this.#face(mins, target && !solved ? add : 0, labels);
  }
  #face(mins, add, labels) {
    const x = this.canvas.getContext('2d'), c = PX / 2, r = c * 0.915, at = (k, deg) => [c + Math.cos(angle(deg)) * r * k, c + Math.sin(angle(deg)) * r * k];
    x.setLineDash([]); x.fillStyle = '#fffaf0'; x.fillRect(0, 0, PX, PX); x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineCap = 'round';
    const hDeg = (addMinutes(mins, 0) / 60) * 30, mDeg = minuteOf(mins) * 6, line = (k, deg, wide, color) => { x.strokeStyle = color; x.lineWidth = wide; x.beginPath(); x.moveTo(c, c); x.lineTo(...at(k, deg)); x.stroke(); };
    if (add) { // The part of the dial that the hand still has to cross, and where both hands end up.
      const long = add >= 60, from = long ? hDeg : mDeg, sweep = long ? add / 2 : add * 6, end = addMinutes(mins, add);
      x.fillStyle = long ? 'rgba(240,96,42,.25)' : 'rgba(31,147,178,.24)'; x.beginPath(); x.moveTo(c, c); x.arc(c, c, r * (long ? 0.55 : 0.78), angle(from), angle(from + sweep)); x.fill();
      x.setLineDash([13, 21]); x.globalAlpha = 0.6; line(0.5, (end / 60) * 30, 19, HOUR); line(0.72, minuteOf(end) * 6, 13, MINUTE); x.globalAlpha = 1; x.setLineDash([]);
    }
    const edge = labels ? 0.85 : 0.97, num = labels ? 0.65 : 0.76;
    for (let i = 0; i < 60; i++) { const big = i % 5 === 0; x.strokeStyle = big ? '#5a3418' : '#cda766'; x.lineWidth = big ? 10 : 4; x.beginPath(); x.moveTo(...at(edge - (big ? 0.075 : 0.035), i * 6)); x.lineTo(...at(edge, i * 6)); x.stroke(); }
    for (let n = 1; n <= 12; n++) { x.fillStyle = '#5a3418'; x.font = `${labels ? 80 : 92}px "Lilita One", sans-serif`; x.fillText(n, ...at(num, n * 30)); if (labels) { x.fillStyle = '#11607a'; x.font = '42px "Lilita One", sans-serif'; x.fillText(n === 12 ? '00' : n * 5, ...at(0.925, n * 30)); } }
    this.texture.needsUpdate = true;
  }
  update(dt, t) {
    if (!this.sway(dt, t)) return; this.now = damp(this.now, this.want, 3.2, dt);
    this.hands[0].rotation.z = (-this.now / 720) * Math.PI * 2; this.hands[1].rotation.z = (-this.now / 60) * Math.PI * 2;
  }
}

const W = 2.12, H = (W * HIGH) / WIDE; // half of the picture board
/** The board with the pictures of src/pictures.js, for money, length and weight. */
export class HangingPicture extends Hanging {
  light = 0.6;
  constructor() {
    super(WIDE, HIGH); const k = new Kit(), y = -0.42 - H; this.state = {};
    for (const s of [-1, 1]) for (let i = 0; i < 2; i++) k.add(new THREE.TorusGeometry(0.11, 0.035, 6, 14), BRASS, { p: [s * 0.5, -0.1 - i * 0.17, 0], r: [0, i % 2 ? Math.PI / 2 : 0, 0], low: LOW });
    k.round(W * 2 + 0.3, H * 2 + 0.3, 0.26, 0.12, WOOD, { p: [0, y, 0], low: DARK }); for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) k.ball(0.12, BRASS, { p: [a * (W + 0.05), y + b * (H + 0.05), 0.12], low: LOW, seg: 10, rows: 8 });
    const page = (this.page = new THREE.Mesh(new THREE.PlaneGeometry(W * 2, H * 2), new THREE.MeshBasicMaterial({ map: this.texture }))); page.position.set(0, y, 0.145); this.swing.add(k.mesh(paint), page);
  }
  /** Shows a question; `state` is for `draw`. What is not given stays as it was, unless the question is new. */
  set(q, state = {}) {
    if (q !== this.q) { this.q = q; this.state = { slide: 0 }; this.goal = null; } if (state.solved && !this.state.solved) this.gust = 1;
    Object.assign(this.state, state); this.on = true; this.#draw();
  }
  #draw() { draw(this.canvas, this.q, this.state); this.texture.needsUpdate = true; }
  /** Moves the ruler, in centimetres. It snaps when it is let go. */
  slide(by, end = false) {
    if (!this.on || this.q.op !== 'r' || !this.q.b || this.state.solved) return; this.goal = null; const to = clamp(this.state.slide + by, 0, 7), at = end ? Math.round(to) : to; if (at === this.state.slide) return; this.state.slide = at; this.#draw();
  }
  /** How many pixels on the screen one centimetre of the ruler is. */
  unit(camera) { const v = (x) => this.page.localToWorld(new THREE.Vector3(x, 0, 0)).project(camera).x; return Math.max(4, ((v(W) - v(-W)) * innerWidth * 28) / WIDE); }
  /** Puts the start of the ruler at the start of the thing. */
  align() { this.goal = this.q.b; }
  update(dt, t) {
    if (!this.sway(dt, t) || this.goal === null || this.goal === undefined) return;
    this.state.slide = damp(this.state.slide, this.goal, 5, dt); if (Math.abs(this.state.slide - this.goal) < 0.02) { this.state.slide = this.goal; this.goal = null; } this.#draw();
  }
}

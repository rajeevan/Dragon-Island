// The baby dragon, and the egg it hatches from. It faces -z and stands on the ground.
import * as THREE from 'three';
import { DRAGON_WEAR } from './clothes.js';
import { Kit, paint, paintTwoSided } from './kit.js';
import { clamp, damp, makeRng, smooth } from './util.js';

export const COLORS = {
  ember: { main: '#f0602a', low: '#bb3413', light: '#f98b4c', wing: '#1f93b2', wingLow: '#11607a', spot: '#ffd54a' },
  lagoon: { main: '#22a7c4', low: '#11607a', light: '#5fc8de', wing: '#f2a52c', wingLow: '#c96f12', spot: '#fff4d8' },
  rose: { main: '#f2557a', low: '#a5173a', light: '#ff8fa8', wing: '#7bbf35', wingLow: '#3f7f1f', spot: '#ffe08a' },
  forest: { main: '#5fae35', low: '#2f6b1c', light: '#94d45c', wing: '#f0602a', wingLow: '#ac3510', spot: '#ffe08a' },
  violet: { main: '#9a62d6', low: '#57309a', light: '#c39af0', wing: '#ff8fb8', wingLow: '#c84f86', spot: '#ffe08a' },
  snow: { main: '#eef4fb', low: '#a3b9d3', light: '#ffffff', wing: '#6fc6ee', wingLow: '#2f86bd', spot: '#a9d8f2' },
  night: { main: '#4a4a9c', low: '#26265c', light: '#7474c8', wing: '#ffc93a', wingLow: '#c9821c', spot: '#ffe08a' },
  gold: { main: '#ffc02e', low: '#c9761a', light: '#ffdc78', wing: '#f2385a', wingLow: '#a5173a', spot: '#fff4d8' },
};
const CREAM = '#fff0cf', INK = '#3a2115', GOLD = '#ffd15a';

function wingShape(c, side) {
  // A scalloped fan: finger bones with skin between them.
  const tip = [[1.9, 1.35, 0.35], [2.35, 0.45, 0.55], [2.0, -0.35, 0.65], [1.2, -0.7, 0.6]], root = [0, 0, 0], low = [0.1, -0.55, 0.25], k = new Kit(), p = [];
  const flip = ([x, y, z]) => [x * side, y, z];
  const mid = (a, b) => [(a[0] + b[0]) / 2 * 0.86, (a[1] + b[1]) / 2 * 0.86, (a[2] + b[2]) / 2];
  const edge = [tip[0], mid(tip[0], tip[1]), tip[1], mid(tip[1], tip[2]), tip[2], mid(tip[2], tip[3]), tip[3], low];
  for (let i = 0; i < edge.length - 1; i++) p.push(flip(root), flip(edge[i]), flip(edge[i + 1]));
  k.tris(p, c.wing, { low: c.wingLow });
  for (const t of tip) {
    const v = new THREE.Vector3(...flip(t)), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), v.clone().normalize());
    k.cyl(0.03, 0.08, v.length(), c.light, { r: new THREE.Euler().setFromQuaternion(q).toArray().slice(0, 3), seg: 6, low: c.main });
  }
  return k.mesh(paintTwoSided);
}

export class Dragon {
  constructor() {
    this.group = new THREE.Group(); this.group.rotation.order = 'YXZ';
    this.body = new THREE.Group(); this.group.add(this.body);
    this.size = 1; this.wings = 0.35; this.wingsNow = 0.35; this.hop = 0; this.chew = 0; this.tilt = 0; this.blink = 2; this.flying = 0; this.wobble = 0; this.sleep = 0; this.wantSleep = 0; this.gape = 0;
    this.mouth = new THREE.Vector3();
    this.paint('ember');
  }
  paint(name) {
    const c = (this.colors = typeof name === 'object' ? name : COLORS[name] ?? COLORS.ember); // a name from COLORS, or colours of its own
    this.body.clear();
    const b = new Kit();
    b.ball(1, c.main, { p: [0, 1.12, 0], s: [0.98, 1.05, 0.92], low: c.low, seg: 24, rows: 16 });
    b.ball(0.82, CREAM, { p: [0, 1.05, -0.3], s: [0.86, 1, 0.82], low: '#f3d391', seg: 22, rows: 14 });
    // Tail: a chain of balls that curls up, with a heart-red tip.
    for (let i = 0; i < 9; i++) { const u = i / 8; b.ball(0.5 * (1 - u * 0.72), c.main, { p: [Math.sin(u * 2.2) * 0.75, 0.62 - Math.sin(u * 2.6) * 0.25 + u * u * 0.75, 0.75 + u * 1.55], low: c.low, seg: 12, rows: 8 }); }
    b.add(new THREE.ConeGeometry(0.34, 0.62, 4), c.wing, { p: [0.62, 1.38, 2.4], r: [0.5, 0, 0], s: [1, 1, 0.45], low: c.wingLow });
    for (const [y, z, s] of [[1.98, 0.62, 0.8], [1.5, 0.93, 1], [1, 1.05, 0.85]]) b.add(new THREE.ConeGeometry(0.2 * s, 0.5 * s, 5), c.wing, { p: [0, y, z], r: [0.95, 0, 0], low: c.wingLow });
    for (const [x, y, z, r] of [[0.8, 1.5, 0.42, 0.13], [0.9, 1.15, 0.3, 0.1], [-0.82, 1.42, 0.42, 0.12], [-0.92, 1.05, 0.25, 0.1], [0.66, 0.85, 0.66, 0.1]]) b.ball(r, c.spot, { p: [x, y, z], seg: 8, rows: 6, low: c.spot });
    this.torso = b.mesh(paint); this.body.add(this.torso);

    this.arms = [-1, 1].map((s) => {
      const g = new THREE.Group(), k = new Kit(); g.position.set(s * 0.82, 1.42, -0.32);
      k.ball(0.22, c.main, { p: [s * 0.1, -0.22, -0.16], s: [0.9, 1.6, 0.9], r: [0.6, 0, s * 0.3], low: c.low, seg: 12, rows: 8 });
      g.add(k.mesh(paint)); this.body.add(g); return g;
    });
    this.feet = [-1, 1].map((s) => {
      const g = new THREE.Group(), k = new Kit(); g.position.set(s * 0.5, 0.45, 0);
      k.ball(0.42, c.main, { p: [0, -0.18, -0.18], s: [0.92, 0.66, 1.3], low: c.low, seg: 14, rows: 9 });
      for (const t of [-0.2, 0, 0.2]) k.ball(0.09, CREAM, { p: [t, -0.26, -0.7 + Math.abs(t) * 0.25], seg: 8, rows: 6 });
      g.add(k.mesh(paint)); this.group.add(g); return g;
    });
    this.group.children.filter((g) => g !== this.body && !this.feet.includes(g) && g !== this.shell && !this.zs?.includes(g)).forEach((g) => this.group.remove(g));
    this.wing = [-1, 1].map((s) => { const g = new THREE.Group(); g.position.set(s * 0.45, 1.75, 0.62); g.add(wingShape(c, s)); this.body.add(g); return g; });

    this.head = new THREE.Group(); this.head.position.set(0, 2.02, -0.12); this.body.add(this.head);
    const h = new Kit();
    h.ball(0.98, c.main, { p: [0, 0.62, 0], s: [1.06, 0.92, 0.95], low: c.main, seg: 26, rows: 18 });
    h.ball(0.58, c.light, { p: [0, 0.32, -0.72], s: [1.12, 0.68, 0.72], low: c.light, seg: 20, rows: 14 });
    for (const s of [-1, 1]) {
      h.ball(0.07, INK, { p: [s * 0.2, 0.52, -1.09], seg: 8, rows: 6, low: INK });
      h.ball(0.17, '#ff9aa9', { p: [s * 0.78, 0.36, -0.58], s: [1, 0.7, 0.5], seg: 10, rows: 7, low: '#ff9aa9' });
      h.add(new THREE.ConeGeometry(0.17, 0.62, 10), GOLD, { p: [s * 0.46, 1.6, 0.08], r: [0.25, 0, -s * 0.28], low: '#e0922a' });
      h.add(new THREE.ConeGeometry(0.24, 0.72, 4), c.wing, { p: [s * 1.13, 0.86, 0.2], r: [0.2, 0, -s * 1.15], s: [1, 1, 0.4], low: c.wingLow });
    }
    for (const [y, z, s] of [[1.55, 0.22, 1], [1.28, 0.68, 0.9]]) h.add(new THREE.ConeGeometry(0.18 * s, 0.5 * s, 5), c.wing, { p: [0, y, z], r: [0.55 + (z > 0.5 ? 0.6 : 0), 0, 0], low: c.wingLow });
    this.head.add(h.mesh(paint));
    // Smile and tongue: the jaw opens to chomp and to breathe fire.
    this.jaw = new THREE.Group(); this.jaw.position.set(0, 0.27, -0.95);
    const j = new Kit();
    j.add(new THREE.TorusGeometry(0.3, 0.04, 6, 16, Math.PI), INK, { r: [0.25, 0, Math.PI], p: [0, 0.06, -0.15], low: INK });
    this.smile = j.mesh(paint, false);
    const o = new Kit(); o.ball(0.27, '#7a1a26', { s: [1.1, 0.95, 0.4], p: [0, -0.04, -0.1], seg: 14, rows: 10, low: '#7a1a26' }); o.ball(0.16, '#ff7d8d', { s: [1.1, 0.6, 0.4], p: [0, -0.16, -0.19], seg: 10, rows: 7, low: '#ff7d8d' });
    this.open = o.mesh(paint, false); this.jaw.add(this.smile, this.open); this.head.add(this.jaw);
    this.eyes = [-1, 1].map((s) => {
      const g = new THREE.Group(), k = new Kit(); g.position.set(s * 0.44, 0.8, -0.74); g.rotation.y = s * 0.35;
      k.ball(0.29, '#ffffff', { s: [0.92, 1.12, 0.55], seg: 18, rows: 12, low: '#ffffff' });
      k.ball(0.2, INK, { p: [-s * 0.03, -0.01, -0.09], s: [0.9, 1.15, 0.5], seg: 16, rows: 10, low: INK });
      k.ball(0.075, '#ffffff', { p: [-s * 0.03 + 0.06, 0.1, -0.18], s: [1, 1, 0.5], seg: 8, rows: 6, low: '#ffffff' });
      g.add(k.mesh(paint, false)); this.head.add(g); return g;
    });
    this.#egg(c); this.#saddle(); this.#snore(); this.gear = null; this.clothes = []; this.wear(this.worn ?? {});
  }
  /** Puts on a hat, something round the neck and glasses, by their names in the wardrobe. */
  wear({ hat, neck, face }) {
    this.worn = { hat, neck, face }; const key = [hat, neck, face].join(); if (this.gear === key) return; this.gear = key; this.tall = DRAGON_WEAR[hat]?.tall ?? 0;
    this.clothes?.forEach((m) => { m.parent?.remove(m); m.geometry.dispose(); });
    this.clothes = [hat, neck, face].filter((id) => DRAGON_WEAR[id]).map((id) => { const w = DRAGON_WEAR[id], k = new Kit(); w.build(k); const m = k.mesh(paintTwoSided); (w.on === 'head' ? this.head : this.body).add(m); return m; });
  }
  /** Three letters Z that drift up while it sleeps. */
  #snore() {
    this.zs?.forEach((z) => z.removeFromParent());
    this.zs = [0, 1, 2].map(() => { const k = new Kit(), b = (p, s, r = 0) => k.add(new THREE.BoxGeometry(...s), '#ffffff', { p, r: [0, 0, r], low: '#cfe6ff' }); b([0, 0.3, 0], [0.66, 0.14, 0.12]); b([0, -0.3, 0], [0.66, 0.14, 0.12]); b([0, 0, 0], [0.8, 0.14, 0.12], -0.84); const m = k.mesh(paint, false); m.visible = false; this.group.add(m); return m; });
  }
  yawn() { this.gape = 1; }
  /** A high seat: the child looks over the dragon's head and hat, so its face stays free when the dragon leans forward to fly. */
  #saddle() {
    const k = new Kit();
    k.ball(0.74, '#f2385a', { p: [0, -0.6, -0.46], s: [1, 0.4, 1], r: [0.62, 0, 0], low: '#b81f40', seg: 18, rows: 10 }).cyl(0.4, 0.52, 0.62, '#a5683a', { p: [0, -0.6, -0.3], r: [0.4, 0, 0], low: '#7d4a28', seg: 16 });
    k.ball(0.62, '#b5713f', { s: [1, 0.3, 1], r: [0.2, 0, 0], low: '#7d4a28', seg: 18, rows: 10 }).ball(0.3, '#d99a5c', { p: [0, 0.16, 0.52], s: [1.5, 1, 0.5], low: '#a5683a' }).add(new THREE.TorusGeometry(0.6, 0.06, 8, 24).rotateX(Math.PI / 2), GOLD, { p: [0, 0.02, 0], r: [0.2, 0, 0], low: '#e0922a' });
    this.saddle = k.mesh(paint); this.saddle.position.set(0, 2.38, 1.3); this.saddle.visible = this.saddled ?? false; this.body.add(this.saddle);
    this.seat = new THREE.Object3D(); this.seat.position.set(0, 2.6, 1.32); this.body.add(this.seat);
  }
  #egg(c) {
    const on = this.shell?.visible ?? false, n = this.cracked ?? 0;
    if (this.shell) this.group.remove(this.shell);
    this.shell = new THREE.Group();
    const shape = (from, to) => new THREE.LatheGeometry(Array.from({ length: 14 }, (_, i) => { const a = from + (to - from) * (i / 13); return new THREE.Vector2(Math.max(0, Math.sin(a) * 1.35), 1.72 - Math.cos(a) * (a > Math.PI / 2 ? 2.05 : 1.62)); }), 28);
    // Angles run from the bottom (0) to the top (PI); the break is at two thirds.
    const cut = Math.PI * 0.6, spots = makeRng(12);
    const half = (from, to) => {
      const k = new Kit(); k.add(shape(from, to), CREAM, { low: from > 1 ? CREAM : '#f0cd8c' });
      for (let i = 0; i < 22; i++) {
        // Spread the spots evenly, and leave out any that would sit across the break.
        const a = Math.acos(1 - 2 * ((i + 0.7) / 22.4)), q = i * 2.4 + 0.4; if (a < from + (from > 1 ? 0.16 : 0.35) || a > to - 0.16) continue;
        const r = Math.sin(a) * 1.33, y = 1.72 - Math.cos(a) * (a > Math.PI / 2 ? 2.05 : 1.62), s = 0.17 + spots() * 0.13, hue = i % 3 ? c.main : c.wing;
        const turn = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(1, 0, 0), new THREE.Vector3(Math.cos(q) * r, (y - 1.72) * 0.6, Math.sin(q) * r).normalize()));
        k.ball(s, hue, { p: [Math.cos(q) * r, y, Math.sin(q) * r], r: turn.toArray().slice(0, 3), s: [0.2, 1, 1], seg: 12, rows: 8, low: hue });
      }
      const m = k.mesh(paintTwoSided); return m;
    };
    this.bottom = half(0.02, cut); this.top = new THREE.Group(); this.top.add(half(cut, Math.PI - 0.001));
    const nest = new Kit(), rng = makeRng(4);
    for (let i = 0; i < 34; i++) { const a = i / 34 * 6.283, r = 1.5 + rng() * 0.3; nest.cyl(0.08, 0.08, 1.5, i % 2 ? '#c98f52' : '#a87445', { centered: true, p: [Math.cos(a) * r, 0.15 + rng() * 0.45, Math.sin(a) * r], r: [Math.PI / 2 + (rng() - 0.5) * 0.4, 0, a + (rng() - 0.5) * 0.5 ], seg: 5 }); }
    this.nest = nest.mesh(paint);
    // Eight crack lines that zigzag around the break.
    this.cracks = Array.from({ length: 8 }, (_, i) => {
      const k = new Kit(), pt = (u, v) => { const a = cut + v, q = Math.PI / 2 + (i + u - 4) * 0.785 * (i % 2 ? 1 : 1); const r = Math.sin(a) * 1.35 + 0.015; return new THREE.Vector3(Math.cos(q) * r, 1.72 - Math.cos(a) * 2.05, -Math.sin(q) * r); };
      let last = pt(0, 0);
      for (let s = 1; s <= 4; s++) {
        const p = pt(s / 4, s === 4 ? 0 : (s % 2 ? 0.17 : -0.12)), d = p.clone().sub(last), m = last.clone().add(p).multiplyScalar(0.5);
        k.cyl(0.05, 0.05, d.length() + 0.04, INK, { centered: true, p: m.toArray(), r: new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())).toArray().slice(0, 3), seg: 5, low: INK });
        last = p;
      }
      const m = k.mesh(paint, false); this.shell.add(m); return m;
    });
    this.shell.add(this.bottom, this.top, this.nest); this.group.add(this.shell);
    this.setEgg(on, n);
  }
  /** Show the egg with n of 8 cracks, or the hatched dragon. */
  setEgg(on, n = 0) {
    this.shell.visible = this.inEgg = on; this.cracked = n; this.body.visible = !on; this.feet.forEach((f) => { f.visible = !on; });
    this.top.position.set(0, 0, 0); this.top.rotation.set(0, 0, 0); this.hatching = 0;
    // Front cracks first, so the child sees them.
    [4, 3, 5, 2, 6, 1, 7, 0].forEach((c, i) => { this.cracks[c].visible = on && i < n; });
  }
  crack(n) { const o = this.hatching; this.setEgg(true, n); this.hatching = o; this.wobble = 1; }
  hatch() { this.body.visible = true; this.feet.forEach((f) => { f.visible = true; }); this.cracks.forEach((c) => { c.visible = false; }); this.hatching = 0.001; }
  jump() { if (this.hop <= 0) this.hop = 1; this.wobble = 1; }
  chomp() { this.chew = 1; }
  wonder() { this.tilt = 1; this.wobble = 0.5; }

  update(dt, t, { speed = 0, turn = 0 } = {}) {
    this.wobble = Math.max(0, this.wobble - dt * 1.4); this.hop = Math.max(0, this.hop - dt * 1.7);
    this.chew = Math.max(0, this.chew - dt * 1.3); this.tilt = Math.max(0, this.tilt - dt * 0.55);
    this.wingsNow = damp(this.wingsNow, this.wings, 3, dt);
    if (this.inEgg) this.shell.rotation.z = Math.sin(t * 22) * this.wobble * 0.13 + Math.sin(t * 2.2) * 0.015;
    if (this.hatching > 0) {
      const h = (this.hatching = Math.min(3, this.hatching + dt * 1.1));
      this.inEgg = false; this.shell.rotation.z = 0;
      this.top.position.set(-h * 1.6, Math.sin(Math.min(1, h) * Math.PI) * 2.4 - Math.max(0, h - 0.7) * 1.4, h * 0.6); this.top.rotation.z = h * 2.2;
      this.shell.scale.setScalar(h > 1.8 ? Math.max(0.001, 1 - (h - 1.8) * 1.2) : 1);
      if (h >= 2.7) { this.shell.visible = false; this.shell.scale.setScalar(1); this.hatching = 0; }
    }
    const peek = this.hatching > 0 ? smooth(0, 0.8, this.hatching) : 1;
    const walk = clamp(speed / 6, 0, 1), up = this.flying, step = t * 9;
    const jump = Math.abs(Math.sin(this.hop * Math.PI * 2)) * 0.75 * (this.hop > 0 ? 1 : 0);
    this.group.scale.setScalar(this.size);
    this.body.position.y = jump + Math.abs(Math.sin(step)) * 0.12 * walk + Math.sin(t * 2.4) * 0.02;
    const squash = 1 + Math.sin(t * 2.4) * 0.015 + (jump ? 0.05 : 0);
    this.body.scale.set((2 - squash) * (0.4 + peek * 0.6), squash * (0.3 + peek * 0.7), (2 - squash) * (0.4 + peek * 0.6));
    this.body.rotation.set(-0.5 * up, 0, -turn * 0.12 + Math.sin(step) * 0.06 * walk);
    this.feet.forEach((f, i) => { const s = Math.sin(step + i * Math.PI); f.position.y = 0.45 + jump + Math.max(0, s) * 0.22 * walk; f.position.z = -Math.cos(step + i * Math.PI) * 0.32 * walk + up * 0.6; f.rotation.x = up * 1.1; });
    const flap = up > 0.05 ? Math.sin(t * 11) * 0.75 : this.hop > 0 ? Math.sin(t * 24) * 0.5 : Math.sin(t * 2) * 0.07;
    this.wing.forEach((w, i) => { const s = i ? 1 : -1; w.scale.setScalar(this.wingsNow); w.rotation.z = s * (0.15 + flap); w.rotation.y = -s * 0.3; });
    this.arms.forEach((a, i) => { a.rotation.x = Math.sin(step + i * Math.PI) * 0.5 * walk - (this.hop > 0 ? 1.8 : 0); });
    const look = Math.sin(t * 0.7) * 0.08;
    this.head.rotation.set(Math.sin(t * 2.4 + 1) * 0.025 + up * 0.35, look, Math.sin(Math.min(1, this.tilt * 2) * Math.PI / 2) * 0.32);
    const doze = (this.sleep = damp(this.sleep, this.inEgg ? 0 : this.wantSleep, 2, dt)); this.gape = Math.max(0, this.gape - dt * 0.45); this.head.rotation.x += Math.sin(this.gape * Math.PI) * 0.25 - doze * (0.3 + Math.sin(t * 1.3) * 0.05); this.head.rotation.z += doze * 0.16;
    this.zs.forEach((z, i) => { const u = (t * 0.28 + i / 3) % 1; z.visible = this.wantSleep === 1 && doze > 0.75; z.position.set(-1.1 - u * 0.9 - Math.sin(u * 7) * 0.15, 3.1 + u * 1.9, -0.8); z.scale.setScalar((0.35 + u * 0.75) * smooth(0, 0.15, u) * smooth(1, 0.8, u) + 0.001); });
    const bite = this.gape > 0 ? Math.sin(this.gape * Math.PI) * 1.2 : this.chew > 0 ? Math.abs(Math.sin(this.chew * Math.PI * 3)) : this.hop > 0 ? 0.9 : 0;
    this.open.scale.set(1, Math.max(0.01, bite), 1); this.open.visible = bite > 0.08; this.smile.visible = !this.open.visible;
    this.blink -= dt; if (this.blink < -0.13) this.blink = 1.6 + Math.random() * 3;
    const lid = this.blink < 0 ? 0.12 : Math.max(0.05, 1 - doze - Math.sin(this.gape * Math.PI) * 0.8); this.eyes.forEach((e) => { e.scale.y = lid; });
    this.mouth.set(0, 2.2, -1.3).multiplyScalar(this.size).applyAxisAngle(new THREE.Vector3(0, 1, 0), this.group.rotation.y).add(this.group.position);
  }
}

// The picture board: the same sum as things you can count. Tens are always two rows of five.
import * as THREE from 'three';
import { Kit, paint } from './kit.js';
import { star } from './clothes.js';
import { damp, makeRng } from './util.js';

const CELL = 1.16;
const geo = (fn) => { const k = new Kit(); fn(k); return k.geometry(); };
const berry = (color, low) => geo((k) => {
  k.ball(0.44, color, { low, s: [1, 0.96, 0.8], seg: 18, rows: 12 }).ball(0.1, '#ffffff', { low: '#ffffff', p: [-0.15, 0.17, 0.31], s: [1.2, 0.8, 0.4], seg: 8, rows: 6 });
  for (let i = 0; i < 4; i++) k.ball(0.14, '#63b52f', { p: [Math.cos(i * 1.57 + 0.8) * 0.13, 0.42, Math.sin(i * 1.57 + 0.8) * 0.1], s: [1.3, 0.4, 1], seg: 7, rows: 5, low: '#34701a' });
});
const stick = (i) => (4.5 - i) * 0.31 + (i < 5 ? 0.04 : -0.04);
// Every island counts with its own things, in two colours that are easy to tell apart: berries, coconuts and limes, gems, apples, coins, sweets, snow globes, crystals and stars.
const gem = (c, low, r) => geo((k) => { k.add(new THREE.OctahedronGeometry(r, 0), c, { s: [1, 1.1, 0.75], flat: true, low }); k.ball(r * 0.16, '#ffffff', { p: [-r * 0.3, r * 0.3, r * 0.36], low: '#ffffff', seg: 6, rows: 5 }); });
const bauble = (c, low, r) => geo((k) => { k.ball(r * 0.95, c, { low, s: [1, 1, 0.85], seg: 18, rows: 12 }).add(new THREE.TorusGeometry(r * 0.93, r * 0.13, 6, 22).rotateX(Math.PI / 2), '#ffffff', { s: [1, 1, 0.87], low: '#dcebf7' }).ball(r * 0.17, '#ffffff', { p: [-r * 0.35, r * 0.5, r * 0.6], low: '#ffffff', seg: 6, rows: 5 }); });
const spark = (c, low, r) => geo((k) => { k.add(star(r * 1.02, r * 0.3, 5, 0.56), c, { low }); });
const coin = (c, low, r) => geo((k) => k.cyl(r, r, r * 0.5, c, { centered: true, r: [Math.PI / 2, 0, 0], seg: 18, low }).add(new THREE.TorusGeometry(r * 0.72, r * 0.1, 5, 18), '#fff4d0', { p: [0, 0, r * 0.26], low: '#fff4d0' }));
const apple = (c, low, r) => geo((k) => k.ball(r * 0.95, c, { low, s: [1, 0.92, 0.8], seg: 18, rows: 12 }).ball(r * 0.2, '#ffffff', { low: '#ffffff', p: [-r * 0.35, r * 0.35, r * 0.66], s: [1, 0.8, 0.4], seg: 7, rows: 5 }).cyl(r * 0.09, r * 0.09, r * 0.5, '#7d5230', { p: [0, r * 0.75, 0], seg: 5 }).ball(r * 0.28, '#63b52f', { p: [r * 0.28, r * 1.08, 0], s: [1.3, 0.55, 0.5], low: '#34701a', seg: 7, rows: 5 }));
const sweet = (c, low, r) => geo((k) => { k.ball(r * 0.72, c, { low, s: [1, 1, 0.8], seg: 16, rows: 12 }).add(new THREE.TorusGeometry(r * 0.42, r * 0.09, 5, 18), '#ffffff', { p: [0, 0, r * 0.45], low: '#ffffff' }); for (const s of [-1, 1]) k.add(new THREE.ConeGeometry(r * 0.42, r * 0.5, 8), c, { p: [s * r * 0.82, 0, 0], r: [0, 0, s * Math.PI / 2], s: [1, 1, 0.5], low }); });
const bead = (c, low, r) => geo((k) => k.ball(r, c, { low, seg: 12, rows: 8 }));
// A stick of ten, with a small gap after the fifth.
const rod = (c, low, back) => geo((k) => { k.round(0.44, 3.26, 0.1, 0.05, back, { p: [0, 0, -0.1] }); for (let i = 0; i < 10; i++) k.ball(0.16, c, { p: [0, stick(i), 0], low, seg: 9, rows: 6 }); });
const things = (big, small, [a, aLow, aBack], [b, bLow, bBack]) => ({ red: big(a, aLow, 0.46), gold: big(b, bLow, 0.46), dot: small(a, aLow, 0.23), sun: small(b, bLow, 0.23), rodRed: rod(a, aLow, aBack), rodSun: rod(b, bLow, bBack) });
const SETS = [
  () => things(berry, bead, ['#f2385a', '#a5173a', '#a5173a'], ['#ffc62e', '#e0851a', '#c96f12']),
  () => things(berry, bead, ['#ff8a2a', '#c9541a', '#a8461a'], ['#8fd03a', '#4f8a1f', '#3f7a1f']),
  () => things(gem, gem, ['#e8304a', '#a01838', '#8a1a34'], ['#22a7c4', '#11607a', '#11607a']),
  () => things(apple, bead, ['#e8304a', '#a01838', '#8a1a34'], ['#f0b52a', '#c9801a', '#a86a14']),
  () => things(coin, coin, ['#ffb52a', '#d9821a', '#b86a14'], ['#3f8fe0', '#1f5aa8', '#1f5aa8']),
  () => things(sweet, bead, ['#f04a9a', '#a8286a', '#a8286a'], ['#2ab0d8', '#147a9a', '#147a9a']),
  () => things(coin, coin, ['#ffc93a', '#c98a1c', '#a86a14'], ['#2fb89a', '#13705c', '#13705c']),
  () => things(bauble, bead, ['#2f8fe0', '#1a559a', '#1a559a'], ['#f2557a', '#b0284a', '#a5284a']),
  () => things(gem, gem, ['#8a4fd8', '#4f2a98', '#4f2a98'], ['#2ac0b0', '#147a78', '#147a78']),
  () => things(berry, bead, ['#ff7d9b', '#c9406a', '#a5305a'], ['#6fb0f0', '#2f6fc0', '#2f6fc0']),
  () => things(spark, spark, ['#8a5ae0', '#5a32a8', '#5a32a8'], ['#ffb52a', '#e0801a', '#c96f12']),
  () => things(gem, gem, ['#8a78c0', '#4f3f88', '#4f3f88'], ['#ff9d2e', '#c9601a', '#c9601a']),
  () => things(coin, coin, ['#f0b84a', '#b87a20', '#8a5a18'], ['#1f93b2', '#11607a', '#11607a']),
  () => things(spark, spark, ['#e0609a', '#982a68', '#982a68'], ['#5f8fe0', '#2f4fa8', '#2f4fa8']),
], made = [];
const shapes = {
  gone: geo((k) => { k.add(new THREE.TorusGeometry(0.34, 0.045, 6, 22), '#cda766', { low: '#cda766' }); }),
  cell: geo((k) => { k.add(new THREE.CylinderGeometry(0.47, 0.47, 0.04, 24).rotateX(Math.PI / 2), '#f3dfae', { low: '#ecd296' }); }),
  nest: geo((k) => {
    const rng = makeRng(8); k.ball(0.66, '#8a5a33', { s: [1, 0.72, 0.4], low: '#6d4426', seg: 16, rows: 10 });
    for (let i = 0; i < 26; i++) { const a = i / 26 * 6.283; k.cyl(0.05, 0.05, 0.62, i % 2 ? '#c98f52' : '#a87445', { centered: true, p: [Math.cos(a) * 0.66, Math.sin(a) * 0.47, 0.18 + rng() * 0.12], r: [0, 0, a + (rng() - 0.5) * 0.7], seg: 5 }); }
  }),
  none: geo((k) => k.add(new THREE.TorusGeometry(0.17, 0.03, 5, 14), '#cda766', { low: '#cda766' })),
  rodNone: geo((k) => { for (const x of [-1, 1]) k.box(0.05, 3.2, 0.05, '#cda766', { p: [x * 0.2, 0, 0], centered: true }); for (const y of [-1, 1]) k.box(0.45, 0.05, 0.05, '#cda766', { p: [0, y * 1.6, 0], centered: true }); }),
  egg: geo((k) => { k.ball(0.235, '#ffffff', { s: [1, 1.3, 0.9], low: '#dcd3ff', seg: 14, rows: 10 }); for (const [x, y] of [[-0.08, 0.1], [0.1, -0.02], [-0.06, -0.14]]) k.ball(0.04, '#1f93b2', { p: [x, y, 0.2], seg: 6, rows: 4, low: '#1f93b2' }); }),
};
let set = 0;
const mesh = (name) => { const m = new THREE.Mesh(shapes[name] ?? (made[set] ??= SETS[set]())[name], paint); m.castShadow = name !== 'cell'; m.receiveShadow = true; return m; };

/** A wooden number tile, for when a part is no longer drawn out. */
function tile(text, size) {
  const cv = document.createElement('canvas'); cv.width = cv.height = 256; const x = cv.getContext('2d');
  x.font = `${[180, 150, 112][String(text).length - 1]}px "Lilita One"`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round'; x.lineWidth = 22; x.strokeStyle = '#5a3418'; x.strokeText(text, 128, 136); x.fillStyle = '#fff'; x.fillText(text, 128, 136);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  const g = new THREE.Group(), k = new Kit(); k.round(1, 1, 0.22, 0.1, '#f0602a', { low: '#c94416' });
  const f = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.9), new THREE.MeshBasicMaterial({ map: t, transparent: true })); f.position.z = 0.125;
  g.add(k.mesh(paint), f); g.scale.setScalar(size); g.userData.free = () => { t.dispose(); f.material.dispose(); }; return g;
}

export class Board {
  constructor() { this.group = new THREE.Group(); this.show = 0; this.grow = 0; this.items = []; this.w = 6; this.h = 3; this.group.visible = false; }
  hide() { this.show = 0; }
  /** Counts with the things of this island. */
  setLand(land) { set = land; }
  /** Lays out a question. `help` is 2 for everything, 1 when the first part is only a number. */
  set(q) {
    this.group.traverse((o) => { o.userData.free?.(); }); this.group.clear(); this.items = []; this.counted = []; this.steps = null;
    const face = new THREE.Group(); this.face = face; this.group.add(face);
    const add = (name, x, y, z = 0.32) => { const m = mesh(name); m.position.set(x, y, z); m.userData = { name, x, y, z, pulse: 0, in: -this.items.length * 0.035 }; m.scale.setScalar(0.001); face.add(m); this.items.push(m); return m; };
    const { a, b, op } = q, help = q.help || 2, spots = [];
    let w, h, rows, cut, low;
    if (op === 'x' && help === 2 && (b > 3 || q.guided)) {
      // Rows and columns, with a gap after five, so a child can see 7 as 5 and 2.
      const C = 0.54, at = (i, n) => (i - (n - 1) / 2) * C + ((i > 4 ? 0.09 : -0.09) * (n > 5 ? 1 : 0)); rows = q.guided ? Math.max(a, q.split.near) : a, cut = q.guided ? Math.min(a, q.split.near) : a, low = cut < rows ? 0.3 : 0; w = Math.max(3, b * C + 0.7); h = rows * C + 0.6 + low;
      for (let r = 0; r < rows; r++) this.counted.push(Array.from({ length: b }, (_, c) => add((low ? r >= cut : r % 2) ? 'sun' : 'dot', at(c, b), -at(r, rows) + (r < cut ? low : -low) / 2, 0.34)));
      this.items.forEach((m, i) => { m.castShadow = false; m.userData.in = -i * Math.min(0.035, 0.9 / this.items.length); });
      this.step = b;
    } else if (op !== 'x' && Math.max(a, q.answer) > 20) {
      // Tens as sticks, ones as loose berries. Taking away may need to open a stick first.
      const plus = op === '+', big = help === 1 ? 2.1 : 0, R = 0.52, U = 0.52, ta = Math.floor(a / 10), ua = a % 10, tb = Math.floor(b / 10), ub = b % 10, open = !plus && help === 2 && ua < ub ? 1 : 0;
      const sticks = help === 1 ? Array(tb).fill(plus ? 'rodSun' : 'rodNone') : plus ? [...Array(ta).fill('rodRed'), ...Array(tb).fill('rodSun')] : [...Array(ta - open - tb).fill('rodRed'), ...Array(tb).fill('rodNone')];
      const loose = help === 1 ? Array(ub).fill(plus ? 'sun' : 'none') : plus ? [...Array(ua).fill('dot'), ...Array(ub).fill('sun')] : [...Array(ua + open * 10 - ub).fill('dot'), ...Array(ub).fill('none')];
      const ww = sticks.length * R, uw = loose.length ? 5 * U : 0, gap = ww && uw ? 0.35 : 0, bg = big ? 0.35 : 0; w = Math.max(3, big + bg + ww + gap + uw + 0.6); h = 3.9;
      const left = -(big + bg + ww + gap + uw) / 2; this.steps = [];
      if (big) { const tl = tile(a, 1.95); tl.position.set(left + big / 2, 0, 0.36); face.add(tl); }
      const lay = (name, x, y, n) => { const m = add(name, x, y, 0.36); if (!name.endsWith('one')) { this.counted.push([m]); this.steps.push(n); } };
      sticks.forEach((k, i) => lay(k, left + big + bg + (i + 0.5) * R, 0, 10));
      loose.forEach((k, i) => lay(k, left + big + bg + ww + gap + ((i % 5) + 0.5) * U, 1.36 - Math.floor(i / 5) * U - (i > 9 ? 0.3 : 0), 1));
      this.step = 1;
    } else if (op === 'x') {
      const cols = Math.min(5, a), rows = Math.ceil(a / 5), W = 1.72, H = 1.5; w = Math.max(3, cols * W) + 0.5; h = rows * H + 0.5;
      for (let i = 0; i < a; i++) {
        const row = Math.floor(i / 5), n = row === rows - 1 ? a - row * 5 : 5, x = ((i % 5) - (n - 1) / 2) * W, y = ((rows - 1) / 2 - row) * H - 0.12;
        const nest = b > 3 ? null : add('nest', x, y, 0.3);
        if (help === 2) for (let e = 0; e < b; e++) this.counted.push([add('egg', x + (e - (b - 1) / 2) * 0.46, y + 0.2, 0.62)]);
        else { const t = tile(b, 0.72); t.position.set(x, y + 0.14, 0.72); face.add(t); if (nest) this.counted.push([nest]); }
      }
      // Count in groups, because that is what multiplying is.
      if (help === 2) this.counted = Array.from({ length: a }, (_, i) => this.counted.slice(i * b, i * b + b).flat());
      this.step = b;
    } else {
      const total = op === '+' ? a + b : a, big = help === 1 ? 2 * CELL : 0, n = help === 1 ? b : total, frames = Math.ceil(n / 10);
      w = 5 * CELL + 0.6 + (big ? big + 0.4 : 0); h = frames * 2 * CELL + (frames - 1) * 0.34 + 0.6;
      const left = -w / 2 + 0.3 + (big ? big + 0.4 : 0);
      for (let i = 0; i < frames * 10; i++) { const f = Math.floor(i / 10); spots.push([left + ((i % 5) + 0.5) * CELL, h / 2 - 0.3 - (Math.floor((i % 10) / 5) + 0.5) * CELL - f * (2 * CELL + 0.34)]); }
      for (const [x, y] of spots) { const c = mesh('cell'); c.position.set(x, y, 0.2); face.add(c); }
      if (big) { const t = tile(a, big * 0.92); t.position.set(-w / 2 + 0.3 + big / 2, 0, 0.36); face.add(t); }
      for (let i = 0; i < n; i++) {
        const first = help === 2 && i < (op === '+' ? a : a - b), gone = op === '-' && !first;
        const m = add(gone ? 'gone' : first || op === '-' ? 'red' : 'gold', ...spots[i], gone ? 0.24 : 0.42);
        if (!gone) this.counted.push([m]);
        else if (help === 2) { // The dragon takes these: they lift off and leave a ring.
          const f = mesh('red'); f.position.set(...spots[i], 0.42); f.userData = { ...m.userData, z: 0.42, fly: 1.1 + (i - (a - b)) * 0.22 }; f.scale.setScalar(0.001); face.add(f); this.items.push(f); m.userData.in = -f.userData.fly;
        }
      }
      this.step = 1;
    }
    this.start = help === 1 && op === '+' ? a : 0;
    const k = new Kit(), wood = '#c98f52';
    k.round(w + 0.5, h + 0.5, 0.3, 0.14, wood, { low: '#a87445' }).round(w + 0.06, h + 0.06, 0.12, 0.05, '#fff4d8', { p: [0, 0, 0.14], low: '#fbe9bd' });
    for (const s of [-1, 1]) k.cyl(0.17, 0.2, 5, '#a87445', { p: [s * (w / 2 - 0.4), -h / 2 - 5, -0.1], seg: 8, low: '#7d5230' });
    face.add(k.mesh(paint));
    this.w = w + 0.5; this.h = h + 0.5; this.show = 1; this.grow = 0;
  }
  /** Makes one part of a split number move: 0 the first, 1 the second, 2 both. */
  focus(q, part) {
    const { parts: [x] = [], of } = q.split; let two;
    if (q.op === 'x') two = [this.items.filter((m) => m.userData.name === 'dot'), this.items.filter((m) => m.userData.name === 'sun')];
    else { const all = this.items.filter((m) => /sun|none|gold|gone|rodSun|rodNone/.test(m.userData.name)), rods = (m) => m.userData.name.startsWith('rod'); if (q.op === '-' && of < 10) all.reverse(); two = of > 10 && all.some(rods) ? [all.filter(rods), all.filter((m) => !rods(m))] : [all.slice(0, x), all.slice(x)]; }
    // Too many rows: they shrink when they are taken off again.
    if (q.op === 'x' && q.split.near > q.a) for (const m of two[1]) m.userData.off = part === 1;
    for (const m of this.items) m.userData.glow = part === 2 ? two.flat().includes(m) : !!two[part]?.includes(m);
  }
  pulse(i) { for (const m of this.counted[i] ?? []) m.userData.pulse = 1; return this.start + (this.steps ? this.steps.slice(0, i + 1).reduce((x, y) => x + y, 0) : (i + 1) * this.step); }
  update(dt, t) {
    this.grow = damp(this.grow, this.show, this.show ? 9 : 14, dt); this.group.visible = this.grow > 0.02; if (!this.group.visible || !this.face) return;
    this.face.scale.setScalar(this.grow); this.face.rotation.x = (1 - this.grow) * -0.6;
    for (const m of this.items) {
      const u = m.userData; u.in += dt; u.pulse = Math.max(0, u.pulse - dt * 2.6);
      const p = Math.min(1, Math.max(0, u.in * 4)), pop = p < 1 ? p * (1 + Math.sin(p * Math.PI) * 0.35) : 1;
      let s = pop + Math.sin(u.pulse * Math.PI) * 0.38 + (u.glow ? 0.1 + Math.sin(t * 6) * 0.1 : 0); if (u.off) s *= 0.4;
      if (u.fly !== undefined) { const f = Math.max(0, u.in - u.fly); m.position.set(u.x - f * f * 3, u.y + Math.sin(Math.min(1, f) * 2) * 1.4 - f * f * 2.5, u.z + f * 4); s *= Math.max(0, 1 - f * 1.3); }
      m.scale.setScalar(Math.max(0.001, s));
    }
  }
}

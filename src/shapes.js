// Shape Island: a side quest with no sums. Stones block the path, and each one is a puzzle about shapes, lying in the island itself:
// stones to drag into a hole, a key that fits a door, mirror stones, a floor picture to slide and a tower of crates to count.
// The puzzles come from src/shapelogic.js and are new every time.
import * as THREE from 'three';
import { GROUND, onPath } from './island.js';
import { Kit, paint } from './kit.js';
import { spot } from './kid.js';
import { t } from './lang.js';
import { DIRS, K, KINDS, cratePuzzle, ext, fillPuzzle, key, keyPuzzle, mine, mirrorPuzzle, mirrored, rot, shuffle, slideHint, slidePuzzle, snap, SOLVED, SLIDE_NEXT, turnN } from './shapelogic.js';
import { clamp, damp, lerp } from './util.js';

/** Where the puzzles stand on the path, and the treasure at the end. */
export const SHAPE_STOPS = [20, 52, 84, 116, 148], CHEST = 176;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const inOut = (u) => (u < 0.5 ? 2 * u * u : 1 - ((-2 * u + 2) ** 2) / 2), outBack = (u) => 1 + 2.2 * (u - 1) ** 3 + 1.2 * (u - 1) ** 2;
const STONES = [['#f08a5a', '#b4532c'], ['#5fc0d8', '#2f7f9a'], ['#f27a96', '#b0405e'], ['#8fcf5a', '#4f8a2c'], ['#ffcf5a', '#c98f2a'], ['#b08ae0', '#6f4fa8']];
const mat = () => new THREE.MeshLambertMaterial({ vertexColors: true });
const mesh = (fn, m = paint) => { const k = new Kit(); fn(k); return k.mesh(m); };
const stoneCell = (k, x, z, c, w, h, y = 0) => k.round(w, h, w, Math.min(0.14, w * 0.15), c[0], { p: [x, y + h / 2, z], low: c[1] });
function label(text, size, color, bg) {
  const c = document.createElement('canvas'); c.width = c.height = size; const x = c.getContext('2d');
  if (bg) { x.fillStyle = bg; x.beginPath(); x.arc(size / 2, size / 2, size * 0.46, 0, 7); x.fill(); }
  x.fillStyle = color; x.font = `${size * 0.62}px "Lilita One", sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(text, size / 2, size * 0.55);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4; return tex;
}
function glowOn(objs, on, color = '#ffe08a') { for (const o of objs) o.traverse((m) => { if (m.material?.emissive) { m.material.emissive.set(on ? color : '#000000'); m.material.emissiveIntensity = on ? 0.45 : 0; } }); }
function blink(obj, times = 7, ms = 380, done) { let n = 0; const iv = setInterval(() => { obj.visible = !obj.visible; if (++n > times) { clearInterval(iv); done?.(); } }, ms); }

/** Moves things smoothly: `to` holds x, y, z, rx, ry, rz, s (scale) or sy (height). */
class Tweens {
  list = [];
  to(o, to, dur = 0.4, { delay = 0, ease = inOut } = {}) { return new Promise((res) => this.list.push({ o, to, dur, t: -delay, ease, res, from: null })); }
  static GET = { x: (o) => o.position.x, y: (o) => o.position.y, z: (o) => o.position.z, rx: (o) => o.rotation.x, ry: (o) => o.rotation.y, rz: (o) => o.rotation.z, s: (o) => o.scale.x, sy: (o) => o.scale.y };
  static SET = { x: (o, v) => (o.position.x = v), y: (o, v) => (o.position.y = v), z: (o, v) => (o.position.z = v), rx: (o, v) => (o.rotation.x = v), ry: (o, v) => (o.rotation.y = v), rz: (o, v) => (o.rotation.z = v), s: (o, v) => o.scale.setScalar(v), sy: (o, v) => (o.scale.y = v) };
  update(dt) {
    for (let i = this.list.length - 1; i >= 0; i--) {
      const w = this.list[i]; w.t += dt; if (w.t < 0) continue;
      w.from ??= Object.fromEntries(Object.keys(w.to).map((k) => [k, Tweens.GET[k](w.o)]));
      const k = Math.min(1, w.t / w.dur), e = w.ease(k); for (const p in w.to) Tweens.SET[p](w.o, lerp(w.from[p], w.to[p], e));
      if (k >= 1) { this.list.splice(i, 1); w.res(); }
    }
  }
}
const wait = (s) => new Promise((r) => setTimeout(r, s * 1000));

// ---------- the puzzles ----------
// Each one is built in a group that stands on the path: local x to the right, local z back towards the camera.
// It gives `picks` (what can be touched), down/move/up for the finger, hint(), view(wide) for the camera, stand(wide) for the dragon, and clear() once solved.

const C = 1.15; // one square of a stone, in metres
function fillHole(level, win, tw) {
  const { hole, pieces } = fillPuzzle(level), [W, H] = ext(hole), inside = new Set(hole.map(K)), g = new THREE.Group(), first = Math.floor(Math.random() * 6);
  const ox = -(W * C) / 2, oz = -2.2 - H * C; // the top-left corner of the hole
  g.add(mesh((k) => {
    for (const [x, y] of hole) k.box(C, 0.04, C, '#4a3020', { p: [ox + (x + 0.5) * C, 0.02, oz + (y + 0.5) * C], low: '#3a2416' });
    for (const [x, y] of hole) for (const [dx, dy] of DIRS) if (!inside.has(K([x + dx, y + dy]))) k.round(dx ? 0.22 : C + 0.22, 0.2, dy ? 0.22 : C + 0.22, 0.06, '#e8dcc8', { p: [ox + (x + 0.5 + dx * 0.5) * C, 0.1, oz + (y + 0.5 + dy * 0.5) * C], low: '#b8a890' });
  }));
  const P = pieces.map((p, i) => ({ i, sol: p.sol, home: p.home, shape: turnN(p.sol, p.turns), at: null, c: STONES[(first + i) % STONES.length], g: new THREE.Group() })), picks = [];
  function build(p) { p.g.clear(); const [w, h] = ext(p.shape), m = mesh((k) => p.shape.forEach(([x, y]) => stoneCell(k, (x - w / 2 + 0.5) * C, (y - h / 2 + 0.5) * C, p.c, C * 0.94, 0.55)), mat()); m.userData.piece = p.i; p.g.add(m); p.mesh = m; picks[p.i] = m; }
  P.forEach((p) => { build(p); g.add(p.g); });
  let lay = null, wide = null, drag = null, done = false;
  const taken = (i) => P.filter((q) => q.i !== i && q.at).flatMap((q) => q.shape.map(([a, b]) => [a + q.at[0], b + q.at[1]]));
  const corner = (p) => { const [w, h] = ext(p.shape); return [(p.g.position.x - ox) / C - w / 2, (p.g.position.z - oz) / C - h / 2]; };
  const homePos = (p) => { const [w, h] = ext(p.shape); return V(ox + (p.at[0] + w / 2) * C, -0.47, oz + (p.at[1] + h / 2) * C); };
  const place = (p, now) => { const s = lay.slots[p.i], to = p.at ? homePos(p) : V(s.x, 0, s.z); if (now) p.g.position.copy(to); else tw.to(p.g, { x: to.x, y: to.y, z: to.z }, 0.25); };
  function layout(w) {
    wide = w; const S = Math.max(...P.map((p) => Math.max(...ext(p.sol)))) * C + 0.5, k = P.length, slots = [];
    if (w) { const cols = k > 2 ? 2 : 1, rows = Math.ceil(k / cols); for (let i = 0; i < k; i++) slots.push({ x: (W * C) / 2 + 0.7 + S / 2 + (i % cols) * S, z: oz + (H * C) / 2 + (Math.floor(i / cols) - (rows - 1) / 2) * S }); }
    else { const cols = k === 3 ? 3 : 2; for (let i = 0; i < k; i++) slots.push({ x: ((i % cols) - (cols - 1) / 2) * S, z: -0.3 + S / 2 + Math.floor(i / cols) * S }); }
    lay = { slots, S }; P.forEach((p) => place(p, true));
  }
  const check = () => { if (!done && P.reduce((a, p) => a + (p.at ? p.shape.length : 0), 0) === hole.length) { done = true; win(); } };
  const api = {
    group: g, picks, kind: 'fill', get locked() { return done; },
    view(w) { if (w !== wide) layout(w); const pts = [V(ox, 0, oz), V(-ox, 0, oz - 0.3), V(ox, 0, oz + H * C), V(-ox, 0, oz + H * C)]; lay.slots.forEach((s) => pts.push(V(s.x - lay.S / 2, 0, s.z - lay.S / 2), V(s.x + lay.S / 2, 0.6, s.z + lay.S / 2))); return { pts, pitch: 1.05 }; },
    stand: (w) => (w ? V(-(W * C) / 2 - 2.6, 0, oz + (H * C) / 2 + 0.4) : V(Math.min(-(W * C) / 2, ...lay.slots.map((q) => q.x - lay.S / 2)) - 1.5, 0, Math.max(...lay.slots.map((q) => q.z)) + lay.S / 2 - 0.8)),
    down(hit, at) { if (done) return; const i = hit.object.userData.piece; if (i === undefined) return; const p = P[i]; drag = { p, start: at.clone(), moved: false, off: p.g.position.clone().sub(at).setY(0) }; },
    move(at) { if (!drag) return; if (!drag.moved && at.distanceTo(drag.start) < 0.35) return; if (!drag.moved) { drag.moved = true; drag.p.at = null; } drag.p.g.position.set(at.x + drag.off.x, 1.1, at.z + drag.off.z - 0.5); },
    up() {
      if (!drag) return; const { p, moved } = drag; drag = null;
      if (!moved) { // a quarter turn; the stones are built again in their new places
        const was = p.at, [x0, y0] = was ? corner(p) : [0, 0]; p.at = null; p.shape = rot(p.shape);
        tw.to(p.g, { ry: p.g.rotation.y - Math.PI / 2, y: was ? 0.6 : 0.35 }, 0.22).then(() => { p.g.rotation.y = 0; build(p); if (was) p.at = snap(hole, taken(p.i), p.shape, x0, y0); place(p); check(); });
        return;
      }
      const [x, y] = corner(p); p.at = snap(hole, taken(p.i), p.shape, x, y); place(p); check();
    },
    hint() {
      const p = P.find((q) => !q.at) ?? P.find((q) => !(q.at && q.at[0] === q.home[0] && q.at[1] === q.home[1] && key(q.shape) === key(q.sol))); if (!p) return;
      if (!p.at && key(p.shape) !== key(p.sol)) { p.shape = p.sol; build(p); place(p, true); }
      const ghost = mesh((k) => p.sol.forEach(([x, y]) => k.round(C * 0.9, 0.08, C * 0.9, 0.05, '#ffffff', { p: [ox + (p.home[0] + x + 0.5) * C, 0.06, oz + (p.home[1] + y + 0.5) * C] })), new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.6 }));
      g.add(ghost); glowOn([p.g], true); blink(ghost, 7, 380, () => { g.remove(ghost); glowOn([p.g], false); });
    },
    async clear() { glowOn(P.map((p) => p.g), true, '#fff2c0'); await wait(0.6); glowOn(P.map((p) => p.g), false); },
  };
  return api;
}

function keyDoor(level, win, tw) {
  const { hole, keys: list } = keyPuzzle(level), colors = shuffle(STONES).slice(0, 4), g = new THREE.Group(), D = 0.62, [bw, bh] = ext(hole), inHole = new Set(hole.map(K));
  const doorZ = -3.2, door = new THREE.Group(); door.position.set(0, 0, doorZ); g.add(door);
  const gx = -(5 * D) / 2, gy = 0.5, hx = Math.floor((5 - bw) / 2), hy = Math.floor((6 - bh) / 2), cellY = (y) => gy + (5.5 - y) * D;
  door.add(mesh((k) => {
    for (let x = 0; x < 5; x++) for (let y = 0; y < 6; y++) if (!inHole.has(K([x - hx, y - hy]))) k.round(D * 0.98, D * 0.98, 0.7, 0.06, '#c9c2d8', { p: [gx + (x + 0.5) * D, cellY(y), 0], low: '#9a92b0' });
    k.box(5 * D, 6 * D, 0.1, '#2a2238', { p: [0, gy, -0.3] });
    k.round(5 * D + 0.3, 0.3, 1, 0.1, '#e8e0f0', { p: [0, gy + 6 * D + 0.15, 0], low: '#b8b0c8' });
    // A golden edge around the hole, so its shape is easy to see.
    for (const [x, y] of hole) for (const [dx, dy] of DIRS) if (!inHole.has(K([x + dx, y + dy]))) k.box(dx ? 0.07 : D + 0.07, dy ? 0.07 : D + 0.07, 0.08, '#ffd15a', { centered: true, p: [gx + (hx + x + 0.5 + dx * 0.5) * D, cellY(hy + y) - dy * 0.5 * D, 0.37], low: '#e0922a' });
  }));
  for (const s of [-1, 1]) g.add(mesh((k) => k.round(0.9, 5.2, 1.1, 0.2, '#b8b0cc', { p: [s * ((5 * D) / 2 + 0.45), 2.6, doorZ], low: '#8a80a0' }).ball(0.55, '#a8f0ea', { p: [s * ((5 * D) / 2 + 0.45), 5.6, doorZ], low: '#4fb0b0' })));
  const holeAt = V(gx + (hx + bw / 2) * D, gy + (6 - hy - bh / 2) * D, doorZ + 0.05), picks = [];
  const keys = list.map((o, i) => {
    const kg = new THREE.Group(), [w, h] = ext(o.shape), S = 0.5, c = colors[i];
    const km = mesh((k) => o.shape.forEach(([x, y]) => k.round(S * 0.96, S * 0.96, 0.45, 0.07, c[0], { p: [(x - w / 2 + 0.5) * S, (h / 2 - y - 0.5) * S, 0], low: c[1] })), mat());
    km.userData.key = i; kg.add(km); picks.push(km);
    const pg = new THREE.Group(); pg.add(mesh((k) => k.round(2.1, 0.3, 1, 0.1, c[0], { low: c[1] }))); kg.position.y = 1.35; pg.add(kg); g.add(pg);
    return { o, kg, pg, km, S };
  });
  let wide = null, done = false;
  const layout = (w) => { wide = w; keys.forEach((k, i) => k.pg.position.set(...(w ? [(i - 1.5) * 2.4, 0, 0.6] : [((i % 2) - 0.5) * 2.7, 0, 0.2 + Math.floor(i / 2) * 2])) ); };
  return {
    group: g, picks, kind: 'key', get locked() { return done; },
    view(w) { if (w !== wide) layout(w); return { pts: [V(-2.6, 0, doorZ), V(2.6, 5.4, doorZ), V(-3.3, 0, w ? 1.4 : 3), V(3.3, 2.2, w ? 1.4 : 3)], pitch: 0.42 }; },
    stand: (w) => (w ? V(-5.3, 0, -1.2) : V(-3.8, 0, 2.6)),
    down(hit) {
      if (done) return; const i = hit.object.userData.key; if (i === undefined) return; const k = keys[i];
      if (!k.o.right) { glowOn([k.kg], true, '#ff6060'); picks.splice(picks.indexOf(k.km), 1); tw.to(k.kg, { rz: 0.25 }, 0.08).then(() => tw.to(k.kg, { rz: -0.25 }, 0.12)).then(() => tw.to(k.kg, { rz: 0 }, 0.08)).then(() => { glowOn([k.kg], false); tw.to(k.kg, { rx: -Math.PI / 2, y: 0.55 }, 0.35); }); return 'wrong'; }
      done = true; const to = k.pg.worldToLocal(g.localToWorld(holeAt.clone()));
      // Up, a turn to fit, and into the hole, growing to its size on the way.
      tw.to(k.kg, { y: k.kg.position.y + 1.4, z: 0.8 }, 0.45).then(() => tw.to(k.kg, { rz: (k.o.turns * Math.PI) / 2, s: D / k.S }, 0.7)).then(() => tw.to(k.kg, { x: to.x, y: to.y, z: to.z + 0.6 }, 0.55)).then(() => tw.to(k.kg, { z: to.z }, 0.3)).then(win);
      return 'right';
    },
    move() {}, up() {},
    hint() { const k = keys.find((x) => x.o.right); glowOn([k.kg], true); tw.to(k.kg, { y: 1.85 }, 0.3).then(() => tw.to(k.kg, { y: 1.35 }, 0.3)); setTimeout(() => glowOn([k.kg], false), 1800); },
    async clear() { const k = keys.find((x) => x.o.right); door.attach(k.kg); await tw.to(door, { y: -4.2 }, 1.1); keys.forEach((x) => tw.to(x.pg, { y: -1 }, 0.4)); },
  };
}

function mirrorStones(level, win, tw) {
  const m = mirrorPuzzle(level), c = STONES[Math.floor(Math.random() * 6)], g = new THREE.Group(), T = 1.05, ox = (-m.cols * T) / 2, oz = -1.8 - m.rows * T;
  const P = (x, y) => V(ox + (x + 0.5) * T, 0, oz + (y + 0.5) * T);
  for (let x = 0; x < m.cols; x++) for (let y = 0; y < m.rows; y++) { const my = mine(m, [x, y]), tile = mesh((k) => k.round(T * 0.94, 0.12, T * 0.94, 0.05, my ? '#dff6ff' : '#f2d8a8', { low: my ? '#9fc8e0' : '#c09a68' })); tile.position.copy(P(x, y)); g.add(tile); }
  const glass = new THREE.Mesh(new THREE.BoxGeometry(m.across ? m.cols * T + 0.4 : 0.14, 1.1, m.across ? 0.14 : m.rows * T + 0.4), new THREE.MeshPhongMaterial({ color: '#bfefff', emissive: '#4fb0d8', emissiveIntensity: 0.3, transparent: true, opacity: 0.55, shininess: 120 }));
  glass.position.set(m.across ? 0 : ox + m.line * T, 0.55, m.across ? oz + m.line * T : oz + (m.rows * T) / 2); g.add(glass);
  const block = () => mesh((k) => stoneCell(k, 0, 0, c, T * 0.8, 0.7), mat());
  const fixed = m.given.map(([x, y]) => { const b = block(); b.position.copy(P(x, y)).setY(0.12); g.add(b); return b; });
  // The pile: as many stones as are needed, beside the child's side.
  const stones = m.want.map((_, i) => { const b = block(); b.userData.stone = i; g.add(b); return { b, at: null, i }; }), picks = stones.map((s) => s.b);
  let wide = null, drag = null, done = false, pile = [];
  const pilePos = (i) => pile[i];
  const layout = (w) => {
    wide = w; const n = stones.length;
    pile = stones.map((_, i) => (w ? V(-ox + 1.3 + (i % 2) * 1.05, 0, oz + 0.6 + Math.floor(i / 2) * 1.05) : V(((i % 3) - 1) * 1.05 + (m.across ? 0 : T), 0, oz + m.rows * T + 0.9 + Math.floor(i / 3) * 1.05)));
    stones.forEach((s) => { if (!s.at) s.b.position.copy(pilePos(s.i)); });
    void n;
  };
  const place = (s) => { const to = s.at ? P(...s.at).setY(0.12) : pilePos(s.i); tw.to(s.b, { x: to.x, y: to.y, z: to.z }, 0.22); };
  const check = () => { const placed = stones.filter((s) => s.at).map((s) => s.at); if (!done && mirrored(m, placed)) { done = true; setTimeout(win, 350); } };
  return {
    group: g, picks, kind: 'mirror', get locked() { return done; },
    view(w) { if (w !== wide) layout(w); const pts = [V(ox, 0, oz), V(-ox, 0, oz), V(ox, 0, oz + m.rows * T), V(-ox, 1, oz + m.rows * T)]; pile.forEach((p) => pts.push(p.clone().add(V(-0.5, 0, -0.5)), p.clone().add(V(0.5, 0.7, 0.5)))); return { pts, pitch: 1.0 }; },
    stand: (w) => (w ? V(ox - 2.4, 0, oz + (m.rows * T) / 2 + 0.4) : V(ox - 1.6, 0, oz + m.rows * T + 0.6)),
    down(hit, at) { if (done) return; const i = hit.object.userData.stone; if (i === undefined) return; drag = { s: stones[i], off: stones[i].b.position.clone().sub(at).setY(0), start: at.clone(), moved: false }; },
    move(at) { if (!drag) return; if (!drag.moved && at.distanceTo(drag.start) < 0.3) return; drag.moved = true; drag.s.b.position.set(at.x + drag.off.x, 1, at.z + drag.off.z - 0.45); },
    up() {
      if (!drag) return; const { s } = drag; drag = null; const p = s.b.position, x = Math.round((p.x - ox) / T - 0.5), y = Math.round((p.z - oz) / T - 0.5), near = Math.hypot((p.x - ox) / T - 0.5 - x, (p.z - oz) / T - 0.5 - y);
      const ok = x >= 0 && y >= 0 && x < m.cols && y < m.rows && mine(m, [x, y]) && near < 0.85 && !stones.some((q) => q !== s && q.at && q.at[0] === x && q.at[1] === y);
      s.at = ok ? [x, y] : null; place(s); check();
    },
    hint() { // the mirror shows its picture for a moment
      const ghosts = m.want.map(([x, y]) => { const b = mesh((k) => stoneCell(k, 0, 0, ['#ffffff', '#ffffff'], T * 0.8, 0.7), new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.45 })); b.position.copy(P(x, y)).setY(0.12); g.add(b); return b; });
      const box = new THREE.Group(); ghosts.forEach((b) => box.attach(b)); g.add(box); blink(box, 5, 450, () => g.remove(box));
    },
    async clear() { const all = [...fixed, ...stones.map((s) => s.b)]; glowOn(all, true); await wait(0.5); all.forEach((b) => tw.to(b, { sy: 0.01 }, 0.4)); tw.to(glass, { y: -0.7 }, 0.6); await wait(0.5); },
  };
}

const PICS = [
  '<rect width="300" height="300" fill="#8fd4f7"/><circle cx="235" cy="65" r="38" fill="#ffd54a"/><path d="M0 230 Q80 160 160 220 T300 200 V300 H0z" fill="#63b52f"/><rect x="60" y="140" width="110" height="100" fill="#f0602a"/><path d="M45 145 L115 80 L185 145z" fill="#a5173a"/><rect x="100" y="190" width="32" height="50" fill="#5a3418"/><rect x="72" y="160" width="22" height="22" fill="#fff4d8"/><path d="M210 240 l20 -60 l20 60z" fill="#34701a"/>',
  '<rect width="300" height="300" fill="#1f93b2"/><path d="M95 70 L110 20 L135 75z M205 70 L190 20 L165 75z" fill="#ffd54a"/><circle cx="150" cy="150" r="100" fill="#f0602a"/><ellipse cx="150" cy="200" rx="62" ry="40" fill="#f98b4c"/><circle cx="112" cy="130" r="22" fill="#fff"/><circle cx="188" cy="130" r="22" fill="#fff"/><circle cx="118" cy="134" r="11" fill="#3a2010"/><circle cx="194" cy="134" r="11" fill="#3a2010"/><circle cx="130" cy="195" r="7" fill="#bb3413"/><circle cx="170" cy="195" r="7" fill="#bb3413"/><path d="M120 225 Q150 245 180 225" fill="none" stroke="#bb3413" stroke-width="7" stroke-linecap="round"/>',
  '<rect width="300" height="300" fill="#fff4d8"/><path d="M0 0h150v150H0z" fill="#f7e3b4"/><path d="M150 150h150v150H150z" fill="#f7e3b4"/><circle cx="75" cy="75" r="50" fill="#f2385a"/><path d="M225 25 L280 125 H170z" fill="#1f93b2"/><rect x="30" y="180" width="90" height="90" rx="10" fill="#63b52f"/><path d="M225 170 l14 30 33 4 -24 22 6 33 -29 -16 -29 16 6 -33 -24 -22 33 -4z" fill="#ffc02e"/>',
];
let pictures = null;
const picture = () => {
  pictures ??= PICS.map((svg) => { const c = document.createElement('canvas'); c.width = c.height = 512; const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; const im = new Image(); im.onload = () => { c.getContext('2d').drawImage(im, 0, 0, 512, 512); tex.needsUpdate = true; }; im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 300">${svg}</svg>`); return tex; });
  return pictures[Math.floor(Math.random() * pictures.length)];
};

function floorPicture(level, win, tw) {
  const tex = picture(), g = new THREE.Group(), T = 1.5, a = slidePuzzle(level), oz = -2 - 3 * T, P = (i) => V(((i % 3) - 1) * T, 0, oz + (Math.floor(i / 3) + 0.5) * T);
  g.add(mesh((k) => { k.round(3 * T + 0.5, 0.1, 3 * T + 0.5, 0.1, '#8a6a4a', { p: [0, 0, oz + 1.5 * T], low: '#6a4a2a' }); k.box(3 * T, 0.04, 3 * T, '#3a2416', { p: [0, 0.08, oz + 1.5 * T] }); }));
  const face = (n) => { const geo = new THREE.PlaneGeometry(T * 0.92, T * 0.92).rotateX(-Math.PI / 2), uv = geo.attributes.uv, cx = n % 3, cy = Math.floor(n / 3); for (let i = 0; i < uv.count; i++) uv.setXY(i, (cx + uv.getX(i)) / 3, 1 - (cy + 1 - uv.getY(i)) / 3); return new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ map: tex })); };
  const picks = [], tiles = [];
  for (let n = 0; n < 9; n++) {
    const tg = new THREE.Group(), base = mesh((k) => k.round(T * 0.94, 0.3, T * 0.94, 0.06, '#e8dcc8', { low: '#a89070' }), mat()), top = face(n);
    top.position.y = 0.305; tg.add(base, top); base.userData.tile = top.userData.tile = n; tg.position.copy(P(a.indexOf(n))).setY(0.08); tiles[n] = tg;
    if (n === 8) { tg.position.y = 2.4; tg.visible = false; } else picks.push(base, top);
    g.add(tg);
  }
  const sign = new THREE.Group(), pic = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 1.8), new THREE.MeshLambertMaterial({ map: tex }));
  sign.add(mesh((k) => k.cyl(0.12, 0.12, 2.2, '#8a5a2c').round(2.1, 2.1, 0.16, 0.06, '#c07a3a', { p: [0, 2.6, 0], low: '#8a5a2c' }))); pic.position.set(0, 2.6, 0.09); sign.add(pic); g.add(sign);
  let wide = null, done = false;
  return {
    group: g, picks, kind: 'slide', get locked() { return done; },
    view(w) { if (w !== wide) { wide = w; sign.position.set(w ? 4.2 : 2.6, 0, w ? oz + 1.5 * T : oz + 3 * T + 1.2); sign.rotation.y = w ? -0.35 : -0.3; } return { pts: [V(-1.5 * T - 0.3, 0, oz), V(1.5 * T + 0.3, 0, oz), V(-1.5 * T, 0, oz + 3 * T), V(1.5 * T, 0, oz + 3 * T), sign.position.clone().add(V(-1, 3.7, 0)), sign.position.clone().add(V(1, 0, 0))], pitch: 0.95 }; },
    stand: (w) => (w ? V(-1.5 * T - 2.5, 0, oz + 1.5 * T + 0.4) : V(-1.5 * T - 1.6, 0, oz + 3 * T + 0.2)),
    down(hit) {
      if (done) return; const n = hit.object.userData.tile; if (n === undefined) return; const i = a.indexOf(n), gap = a.indexOf(8);
      if (!SLIDE_NEXT[gap].includes(i)) { tw.to(tiles[n], { y: 0.3 }, 0.1).then(() => tw.to(tiles[n], { y: 0.08 }, 0.1)); return; }
      [a[i], a[gap]] = [a[gap], a[i]]; const p = P(gap); tw.to(tiles[n], { x: p.x, z: p.z }, 0.2); glowOn(tiles, false);
      if (a.join('') === SOLVED) { done = true; const e = tiles[8]; e.visible = true; e.position.x = P(8).x; e.position.z = P(8).z; tw.to(e, { y: 0.08 }, 0.5, { delay: 0.25, ease: outBack }).then(() => wait(0.3)).then(win); }
    },
    move() {}, up() {},
    hint() { const n = slideHint(a); if (n >= 0) { glowOn([tiles[n]], true); setTimeout(() => glowOn([tiles[n]], false), 2200); } },
    async clear() { glowOn(tiles, true, '#fff2c0'); await wait(0.6); glowOn(tiles, false); tw.to(sign, { s: 0.01 }, 0.4); },
  };
}

function crateTower(level, win, tw) {
  const { h, n, choices, max } = cratePuzzle(level), gw = h[0].length, gd = h.length, g = new THREE.Group(), B = 1.1;
  // The tower stands turned, so two sides can be seen, with the tall end at the back.
  const stack = new THREE.Group(); stack.rotation.y = -Math.PI / 4; stack.position.set(0, 0, -4.2); g.add(stack); const cubes = [];
  h.forEach((row, y) => row.forEach((k, x) => { for (let z = 0; z < k; z++) { const c = STONES[Math.floor(Math.random() * 6)], b = mesh((kk) => { kk.round(B * 0.98, B * 0.98, B * 0.98, 0.08, c[0], { p: [0, B / 2, 0], low: c[1] }); for (const s of [-1, 1]) kk.box(B, 0.1, 0.1, c[1], { p: [0, B / 2 + s * B * 0.36, B * 0.49] }).box(0.1, 0.1, B, c[1], { p: [B * 0.49, B / 2 + s * B * 0.36, 0] }); }, mat()); b.position.set((x - (gw - 1) / 2) * B, z * B, (y - (gd - 1) / 2) * B); stack.add(b); cubes.push(b); } }));
  const picks = [], tags = [];
  const rocks = choices.map((v) => { const sg = new THREE.Group(), disc = mesh((k) => k.cyl(0.62, 0.7, 0.35, '#e8dcc8', { low: '#a89070', seg: 20 }), mat()), face = new THREE.Mesh(new THREE.CircleGeometry(0.56, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: label(String(v), 256, '#5a3418'), transparent: true })); face.position.y = 0.36; sg.add(disc, face); disc.userData.n = face.userData.n = v; picks.push(disc, face); g.add(sg); return { sg, v, disc, face }; });
  let wide = null, done = false;
  return {
    group: g, picks, kind: 'crates', get locked() { return done; },
    view(w) { if (w !== wide) { wide = w; rocks.forEach((s, i) => s.sg.position.set(w ? (i - 1.5) * 1.75 : ((i % 2) - 0.5) * 1.7 + 0.4, 0, w ? 0.6 : 0.2 + Math.floor(i / 2) * 1.6)); } return { pts: [V(-2.6, 0, -6.4), V(2.6, max * B + 0.4, -6.4), V(-3.2, 0, 1.6), V(3.2, 0.4, w ? 1.6 : 2.4)], pitch: 0.62 }; },
    stand: (w) => (w ? V(-3.9, 0, -3) : V(-2.7, 0, 1.9)),
    down(hit) {
      if (done) return; const v = hit.object.userData.n; if (v === undefined) return; const s = rocks.find((x) => x.v === v);
      if (v === n) { done = true; glowOn([s.sg], true, '#9cf07a'); tw.to(s.sg, { y: 0.4 }, 0.2).then(() => tw.to(s.sg, { y: 0 }, 0.2)).then(() => wait(0.3)).then(win); return 'right'; }
      glowOn([s.sg], true, '#ff6060'); tw.to(s.sg, { y: -0.3 }, 0.3); picks.splice(picks.indexOf(s.disc), 1); picks.splice(picks.indexOf(s.face), 1); return 'wrong';
    },
    move() {}, up() {},
    hint() { if (tags.length) return; h.forEach((row, y) => row.forEach((k, x) => { if (!k) return; const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: label(String(k), 128, '#5a3418', '#ffffff'), depthTest: false })); sp.scale.setScalar(0.7); sp.position.set((x - (gw - 1) / 2) * B, k * B + 0.45, (y - (gd - 1) / 2) * B); stack.add(sp); tags.push(sp); })); },
    async clear() { tags.forEach((s) => (s.visible = false)); cubes.forEach((b, i) => { const s = i % 2 ? 1 : -1; tw.to(b, { x: b.position.x + s * (4 + Math.random() * 3), y: 0, z: b.position.z + (Math.random() - 0.5) * 4, rx: Math.random() * 3, rz: Math.random() * 3 }, 0.7, { delay: i * 0.04 }); }); rocks.forEach((s) => tw.to(s.sg, { y: -0.5 }, 0.5)); await wait(1); },
  };
}
const MAKE = { fill: fillHole, key: keyDoor, mirror: mirrorStones, slide: floorPicture, crates: crateTower };

// ---------- one visit to the island ----------
/** Runs one walk across Shape Island. The game hands over its scene, camera, dragon and child, and gets them back when `play` ends. */
export class ShapeRun {
  constructor(game) {
    this.game = game; this.wings = game.dragon.wings; this.tw = new Tweens(); this.s = 6; this.lat = 0; this.face = 0; this.walking = null; this.mode = 'walk'; this.puzzle = null; this.eye = V(); this.aim = V(); this.off = [0, 0]; this.cut = true; this.held = false;
    const ui = game.hud.$('.play'); ui.insertAdjacentHTML('beforeend', `<div class="shape-card"><span class="why"></span><span class="dots"></span><h2></h2><p></p></div><div class="shape-tools"><button class="help shape-help">${t('helpMe')}</button><button class="help shape-other">${t('shapeOther')}</button></div>`);
    this.card = ui.querySelector('.shape-card'); this.tools = ui.querySelector('.shape-tools');
    this.tools.querySelector('.shape-help').onclick = () => { game.sound.tap(); if (this.mode === 'puzzle' && !this.puzzle.locked) this.puzzle.hint(); };
    this.tools.querySelector('.shape-other').onclick = () => { game.sound.tap(); if (this.mode === 'puzzle' && !this.puzzle.locked) { this.#drop(this.puzzle); this.puzzle = this.#make(this.at); this.#show(); } };
    const el = game.renderer.domElement, ray = (this.ray = new THREE.Raycaster());
    const cast = (e) => ray.setFromCamera(new THREE.Vector2((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2), game.camera);
    const ground = (pz) => { const out = V(), pl = new THREE.Plane().setFromNormalAndCoplanarPoint(V(0, 1, 0), pz.group.localToWorld(V(0, 0.6, 0))); return ray.ray.intersectPlane(pl, out) ? pz.group.worldToLocal(out) : null; };
    this.listen = {
      pointerdown: (e) => { if (this.mode !== 'puzzle' || game.paused) return; cast(e); const pz = this.puzzle, hit = ray.intersectObjects(pz.picks, false)[0]; if (!hit) return; this.held = true; const r = pz.down(hit, ground(pz) ?? V()); if (r === 'wrong') { game.sound.hmm(); game.dragon.wonder(); } },
      pointermove: (e) => { if (!this.held) return; cast(e); const p = ground(this.puzzle); if (p) this.puzzle.move(p); },
      pointerup: () => { if (!this.held) return; this.held = false; this.puzzle.up(); },
    };
    this.listen.pointercancel = this.listen.pointerup;
    for (const [n, f] of Object.entries(this.listen)) el.addEventListener(n, f);
    const k = new Kit(); k.round(1.8, 1.1, 1.2, 0.12, '#a0612a', { low: '#6a3a14' }).box(0.3, 1.14, 1.24, '#ffc02e', { low: '#c98f2a' });
    this.chest = new THREE.Group(); this.chest.add(k.mesh(paint)); this.lid = new THREE.Group(); this.lid.add(new Kit().round(1.8, 0.45, 1.2, 0.15, '#c07a3a', { p: [0, 0, 0.6], low: '#8a5a2c' }).box(0.3, 0.5, 1.24, '#ffc02e', { p: [0, 0, 0.6] }).mesh(paint)); this.lid.position.set(0, 1.1, -0.6); this.chest.add(this.lid);
    this.gold = new Kit(); for (let i = 0; i < 7; i++) this.gold.cyl(0.18, 0.18, 0.06, '#ffd54a', { p: [(Math.random() - 0.5) * 1.2, 1.05 + Math.random() * 0.2, (Math.random() - 0.5) * 0.7], r: [Math.random(), 0, Math.random()], low: '#e0922a', seg: 12 }); this.gold = this.gold.mesh(paint); this.gold.visible = false; this.chest.add(this.gold);
    const p = onPath(CHEST, 2.6); this.chest.position.set(p.x, GROUND + 0.1, p.z); this.chest.rotation.y = p.yaw; game.scene.add(this.chest);
  }
  get wide() { return innerWidth > innerHeight; }
  /** Walks to the five stones in turn. Resolves when the treasure is found. */
  async play(go, level) {
    const g = this.game; this.level = level; this.kinds = shuffle(KINDS); this.at = 0; this.puzzle = this.#make(0); this.cut = true;
    await go(this.#walk(SHAPE_STOPS[0] - this.#stand().z, this.#stand().x));
    for (let i = 0; i < SHAPE_STOPS.length; i++) {
      this.at = i; this.#show(); await go(new Promise((r) => (this.solved = r)));
      this.mode = 'busy'; this.card.classList.remove('on'); this.tools.classList.remove('on'); g.hud.cheer(g.praise()); g.hud.confetti(); g.sound.fanfare();
      await go(wait(0.9)); await go(this.puzzle.clear()); g.dragon.jump(); g.kid.jump(); const old = this.puzzle;
      if (i + 1 < SHAPE_STOPS.length) { this.puzzle = this.#make(i + 1); this.mode = 'walk'; await go(this.#walk(SHAPE_STOPS[i + 1] - this.#stand().z, this.#stand().x)); }
      else { this.mode = 'walk'; await go(this.#walk(CHEST - 2.5, -2.2)); this.mode = 'chest'; this.tw.to(this.lid, { rx: -1.9 }, 0.6); this.gold.visible = true; g.sound.fanfare(); g.hud.confetti(); }
      this.#drop(old);
    }
  }
  /** Back to how the game was. */
  stop() {
    for (const [n, f] of Object.entries(this.listen)) this.game.renderer.domElement.removeEventListener(n, f);
    this.card.remove(); this.tools.remove(); if (this.puzzle) this.#drop(this.puzzle); this.chest.removeFromParent(); this.solved = null; this.game.dragon.wings = this.wings;
  }
  #make(i) {
    const pz = MAKE[this.kinds[i]](this.level, () => this.solved?.(), this.tw), p = onPath(SHAPE_STOPS[i]);
    pz.group.position.set(p.x, GROUND + 0.12, p.z); pz.group.rotation.y = p.yaw; this.game.scene.add(pz.group); pz.view(this.wide); return pz;
  }
  #drop(pz) { pz.group.removeFromParent(); pz.group.traverse((o) => { o.geometry?.dispose(); for (const m of [o.material ?? []].flat()) { if (m !== paint) { m.map?.dispose(); m.dispose(); } } }); }
  /** Where the dragon waits beside a puzzle. Upright, a step further out, so its wings never cover a stone. */
  #stand(pz = this.puzzle) { const v = pz.stand(this.wide); v.x -= this.wide ? 0.6 : 1.1; return v; }
  #walk(s, lat) { return new Promise((res) => { this.walking = { s, lat, res, from: this.s, fromLat: this.lat }; }); }
  #show() {
    const kind = this.kinds[this.at]; this.mode = 'puzzle';
    this.card.querySelector('.why').textContent = t('shapeStone', { n: this.at + 1, all: SHAPE_STOPS.length });
    this.card.querySelector('.dots').innerHTML = SHAPE_STOPS.map((_, i) => `<i class="${i < this.at ? 'done' : i === this.at ? 'now' : ''}"></i>`).join('');
    this.card.querySelector('h2').textContent = t('shapeTitle', {}, KINDS.indexOf(kind)); this.card.querySelector('p').textContent = t('shapeAsk', {}, KINDS.indexOf(kind));
    this.card.classList.add('on'); this.tools.classList.add('on');
  }
  /** After a turn of the phone: everything is laid out again for the new shape of the screen. */
  resize() { this.cut = true; if (this.mode === 'puzzle' && this.puzzle) { this.puzzle.view(this.wide); this.s = SHAPE_STOPS[this.at] - this.#stand().z; this.lat = this.#stand().x; } }
  update(dt, T) {
    const g = this.game, d = g.dragon, kid = g.kid; this.tw.update(dt);
    if (this.walking) { const w = this.walking, left = w.s - this.s, step = Math.min(Math.abs(left), 6 * dt); this.s += Math.sign(left) * step; this.lat = lerp(w.fromLat, w.lat, clamp(1 - Math.abs(w.s - this.s) / (Math.abs(w.s - w.from) || 1), 0, 1)); if (Math.abs(w.s - this.s) < 0.01) { this.walking = null; w.res(); } }
    const p = onPath(this.s, this.lat), wide = this.wide; this.face = damp(this.face, this.mode === 'puzzle' || this.mode === 'busy' ? 1 : 0, 4, dt);
    d.group.position.set(p.x, GROUND + 0.12, p.z); d.group.rotation.set(0, p.yaw + this.face * (wide ? -1.3 : Math.PI - 0.9), 0); d.flying = 0; d.wings = this.mode === 'puzzle' || this.mode === 'busy' ? Math.min(this.wings, 0.6) : this.wings; d.update(dt, T, { speed: this.walking ? 6 : 0 });
    if (kid.group.visible) { const kp = onPath(this.s + lerp(1.2, wide ? -1.7 : -0.9, this.face), this.lat + lerp(2.2, wide ? -1.5 : -1.3, this.face)); d.group.updateMatrixWorld(true); kid.update(dt, T, { speed: this.walking ? 6 : 0, ground: spot(V(kp.x, GROUND + 0.12, kp.z), p.yaw + this.face * (wide ? -1.1 : Math.PI - 0.3)), seat: { p: d.seat.getWorldPosition(V()), q: d.seat.getWorldQuaternion(new THREE.Quaternion()) }, riding: false }); }
    this.#look(dt);
  }
  #free() {
    const w = innerWidth, h = innerHeight; if (this.mode !== 'puzzle') return [0, 0, w, h];
    const a = this.card.getBoundingClientRect(), b = this.tools.getBoundingClientRect();
    return this.wide ? [a.right + 10, 8, w - 8, h - 8] : [8, a.bottom + 6, w - 8, b.top - 6];
  }
  #fit(pz) {
    const cam = this.game.camera, { pts, pitch } = pz.view(this.wide), st = this.#stand(pz), s = this.game.dragon.size, box = new THREE.Box3();
    pts.push(...(this.wide ? [V(-2.8, 0, 2.2), V(1.3, 3.7 * s, -0.6)] : [V(-2.6, 0, 1.6), V(1.2, 3.7 * s, -0.8)]).map((v) => v.add(st))); pts.forEach((v) => box.expandByPoint(v));
    const c = box.getCenter(V()), w = innerWidth, h = innerHeight, [x0, y0, x1, y1] = this.#free(), ax = (x1 - x0) / w, ay = (y1 - y0) / h, dir = V(0, Math.sin(pitch), Math.cos(pitch)), at = (v) => pz.group.localToWorld(v.clone());
    const test = cam.clone(); test.clearViewOffset(); test.aspect = w / h; test.updateProjectionMatrix(); let lo = 2, hi = 120;
    for (let i = 0; i < 22; i++) {
      const D = (lo + hi) / 2; test.position.copy(at(c.clone().addScaledVector(dir, D))); test.lookAt(at(c)); test.updateMatrixWorld();
      if (pts.every((v) => { const q = at(v).project(test); return Math.abs(q.x) <= ax * 0.94 && Math.abs(q.y) <= ay * 0.94 && q.z < 1; })) hi = D; else lo = D;
    }
    return { eye: at(c.clone().addScaledVector(dir, hi)), aim: at(c), off: [w / 2 - (x0 + x1) / 2, h / 2 - (y0 + y1) / 2] };
  }
  #look(dt) {
    const cam = this.game.camera, wide = this.wide; let e, a, o = [0, 0];
    if (this.mode === 'puzzle' || this.mode === 'busy') ({ eye: e, aim: a, off: o } = this.#fit(this.puzzle));
    else if (this.mode === 'chest') { const p = onPath(CHEST - 1.5, 0.4), q = onPath(CHEST - (wide ? 12 : 17), 0.5); e = V(q.x, GROUND + (wide ? 7 : 9), q.z); a = V(p.x, GROUND + 1.2, p.z); o = wide ? [innerWidth * 0.24, 0] : [0, innerHeight * 0.12]; }
    else { const far = wide ? 1 : 1.35, b = onPath(this.s - 9.5 * far, this.lat * 0.5), f = onPath(this.s + 9, this.lat * 0.4); e = V(b.x, 7.1 * (wide ? 1 : 1.12), b.z); a = V(f.x, 2.6, f.z); }
    const k = this.cut ? 1 : 1 - Math.exp(-3.5 * dt); this.cut = false;
    this.eye.lerp(e, k); this.aim.lerp(a, k); this.off = this.off.map((v, i) => lerp(v, o[i], k));
    cam.position.copy(this.eye); cam.lookAt(this.aim); cam.setViewOffset(innerWidth, innerHeight, this.off[0], this.off[1], innerWidth, innerHeight);
  }
}

// Challenge Island: one big island where the big dragon of every island lives.
// Three roads leave the square in the middle, and each one forks twice. A fingerpost at every fork says which island and which kind of sums lie that way.
// The child drags the dragon anywhere along the roads, or flies. Three warm-up gates stand before each big dragon; once the first is answered,
// the rest (the other gates and the big dragon) follows by itself. Flying never skips the warm-ups. After the big dragon the child walks back on their own.
// The sums are asked the game's own way (Game.stageAt and Game.sumsHere in src/main.js), from the island's own lessons, the hardest ones the child has met.
import * as THREE from 'three';
import { BOSSES } from './bosses.js';
import { Dragon } from './dragon.js';
import { payExtra } from './earn.js';
import { GROUND, PLANTS } from './island.js';
import { spot } from './kid.js';
import { Kit, paint, paintTwoSided, sand } from './kit.js';
import { LANDS } from './lands.js';
import { t } from './lang.js';
import { LESSONS, MISSING_FROM, PER_ISLAND } from './lessons.js';
import { MONSTERS } from './stops.js';
import { clamp, damp, fbm, lerp, makeRng, noise, smooth } from './util.js';
import { purse } from './wardrobe.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const angLerp = (a, b, k) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k;
const yawOf = (dx, dz) => Math.atan2(-dx, -dz); // the dragon looks along -z
const fwdOf = (yaw) => V(-Math.sin(yaw), 0, -Math.cos(yaw)), rightOf = (yaw) => V(Math.cos(yaw), 0, -Math.sin(yaw));
const shuffle = (a) => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const FLOOR = GROUND + 0.12, HIGH = GROUND + 11;
/** How many sums: warm-up gates before each big dragon, its own sums, and the crown dragon's. */
export const GATES = 3, ASKS = 5, CROWN_ASKS = 8;
/** Stars to medal: 0 gold, 1 silver, 2 bronze. */
export const medalOf = (stars, of = ASKS) => (stars >= of - (of > ASKS ? 1 : 0) ? 0 : stars >= Math.ceil(of * 0.5) ? 1 : 2);

// ---------- the map: a square in the middle, three roads that fork twice, and an arena for every big dragon ----------
const SQUARE = 12.5, RING = 9, ARENA_R = 11, MID_R = 46, FORK_R = 86, ARENA_AT = 136;
const deg = (d) => (d * Math.PI) / 180, polar = (r, a) => [Math.cos(deg(a)) * r, Math.sin(deg(a)) * r];
/** The roads: [what the board says (index in clRoads), symbol, colour, angle], and under each road two forks with three islands each. */
export const ROADS = [
  { id: 'a', name: 0, sym: '+−', color: '#f0602a', at: -90, forks: [{ id: 'a1', name: 3, sym: '20', color: '#f0602a', isles: [0, 1, 2] }, { id: 'a2', name: 4, sym: '100', color: '#ac3510', isles: [3, 4, 5] }] },
  { id: 'b', name: 1, sym: '×', color: '#1f93b2', at: 30, forks: [{ id: 'b1', name: 5, sym: '?', color: '#7a6fd0', isles: [6, 8, 10] }, { id: 'b2', name: 6, sym: '×', color: '#1f93b2', isles: [9, 11, 14] }] },
  { id: 'c', name: 2, sym: 'coin', color: '#3f9a4a', at: 150, forks: [{ id: 'c1', name: 7, sym: 'cm', color: '#3f9a4a', isles: [7, 12, 15] }, { id: 'c2', name: 8, sym: 'clock', color: '#9a5fd0', isles: [16, 13, 17] }] },
];
/** The symbol on the sign of each island. */
const SYMS = ['20', '20', '20', '100', '100', '100', 'dots', 'coin', '?', '×', '+2', '×', 'cm', 'bars', '×', 'kg', 'clock', 'book'];
const NODES = { sq: [0, 0] }, ARENA = [], UNDER = {};
for (const r of ROADS) {
  NODES[r.id] = polar(MID_R, r.at); UNDER[r.id] = r.forks.flatMap((f) => f.isles);
  r.forks.forEach((f, k) => { const a = r.at + (k ? 30 : -30); NODES[f.id] = polar(FORK_R, a); UNDER[f.id] = f.isles; f.isles.forEach((i, n) => { ARENA[i] = polar(ARENA_AT, a + (n - 1) * 20); }); });
}
const SIGN = Object.fromEntries(ROADS.flatMap((r) => [[r.id, r], ...r.forks.map((f) => [f.id, f])]));
const LINKS = ROADS.flatMap((r) => [['sq', r.id], ...r.forks.flatMap((f) => [[r.id, f.id], ...f.isles.map((i) => [f.id, i])])]);
const at2 = (id) => (typeof id === 'number' ? ARENA[id] : NODES[id]);
/** Where everything lies, for the tests: the middle of each arena. */
export const LAYOUT = { arenas: ARENA, nodes: NODES, radius: ARENA_R };

class Route {
  constructor(pts) { this.pts = pts; this.cum = [0]; for (let i = 1; i < pts.length; i++) this.cum.push(this.cum[i - 1] + pts[i].distanceTo(pts[i - 1])); this.len = this.cum.at(-1); }
  at(s) {
    s = clamp(s, 0, this.len); let i = 1; while (i < this.cum.length - 1 && this.cum[i] < s) i++;
    const a = this.pts[i - 1], b = this.pts[i], k = (s - this.cum[i - 1]) / (this.cum[i] - this.cum[i - 1] || 1);
    return { p: a.clone().lerp(b, k), d: b.clone().sub(a).setY(0).normalize() };
  }
  reversed() { return new Route([...this.pts].reverse()); }
}
const EDGES = (() => {
  const rng = makeRng(2028);
  return LINKS.map(([from, to], n) => {
    const [ax, az] = at2(from), [bx, bz] = at2(to), dir = V(bx - ax, 0, bz - az).normalize(), len = Math.hypot(bx - ax, bz - az);
    const p0 = from === 'sq' ? V(ax + dir.x * RING, FLOOR, az + dir.z * RING) : V(ax, FLOOR, az), p2 = V(bx, FLOOR, bz);
    const c = p0.clone().lerp(p2, 0.5).addScaledVector(V(-dir.z, 0, dir.x), (rng() * 2 - 1) * 0.1 * len), pts = [], N = Math.ceil(len);
    for (let i = 0; i <= N; i++) { const k = i / N, u = 1 - k; pts.push(V(u * u * p0.x + 2 * u * k * c.x + k * k * p2.x, FLOOR, u * u * p0.z + 2 * u * k * c.z + k * k * p2.z)); }
    return { from, to, route: new Route(pts), n };
  });
})();
const out = (id) => EDGES.filter((e) => e.from === id), into = (id) => EDGES.find((e) => e.to === id);
const below = (e) => (typeof e.to === 'number' ? [e.to] : UNDER[e.to]);

// ---------- the ground ----------
const SEGS = []; for (const e of EDGES) { const p = e.route.pts; for (let i = 0; i + 3 < p.length; i += 3) SEGS.push([p[i].x, p[i].z, p[i + 3].x, p[i + 3].z]); const l = p.at(-1), q = p[Math.max(0, p.length - 4)]; SEGS.push([q.x, q.z, l.x, l.z]); }
const DISCS = [[0, 0, SQUARE], ...ARENA.map(([x, z]) => [x, z, ARENA_R])];
const inDisc = (x, z, less = 0.8) => DISCS.some(([cx, cz, r]) => Math.hypot(x - cx, z - cz) < r - less);
function roadDist(x, z) {
  let best = 1e9;
  for (const [ax, az, bx, bz] of SEGS) { const dx = bx - ax, dz = bz - az, k = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1), 0, 1), ex = ax + dx * k - x, ez = az + dz * k - z; best = Math.min(best, ex * ex + ez * ez); }
  best = Math.sqrt(best);
  for (const [cx, cz, r] of DISCS) best = Math.min(best, Math.max(0, Math.hypot(x - cx, z - cz) - r));
  return best;
}
const shoreAt = (x, z) => { const a = Math.atan2(z, x); return 178 + 10 * Math.sin(a * 3 + 1) + 6 * Math.sin(a * 7 + 2) - Math.hypot(x, z); };
function heightOf(x, z, d) {
  const sh = shoreAt(x, z), hill = smooth(9, 30, d) * smooth(6, 34, sh) * (2 + fbm(x * 0.03 + 5, z * 0.03) * 13);
  return lerp(-5, GROUND + hill + (noise(x * 0.12, z * 0.12) - 0.5) * 0.5 * smooth(5, 12, d), smooth(-9, 9, sh));
}
const nearest = (x, z) => { let k = 0, d = 1e9; ARENA.forEach(([ax, az], i) => { const e = Math.hypot(x - ax, z - az); if (e < d) { d = e; k = i; } }); return [k, d]; };
const colors = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, new THREE.Color(v)]));
const BASE = colors({ beach: '#f3d391', grass: '#94c24a', deep: '#5fa53a', steep: '#dd9a5c', path: '#fbe6a4', verge: '#e6b96c', wet: '#d9a35c' });
const tint = (P, o, sh, d, n, slope, h, deepN) => o.copy(P.beach).lerp(P.grass, smooth(9, 20, sh + n * 8) * smooth(4.5, 9, d + n * 2)).lerp(P.deep, smooth(0.5, 1, deepN) * smooth(16, 30, sh) * smooth(9, 14, d)).lerp(P.steep, smooth(0.75, 1.3, slope)).lerp(P.wet, smooth(0.9, -1, h) * 0.6);
/** The land: the game's own colours, and near each arena the colours of the island that big dragon comes from. */
function ground() {
  const HALF = 200, CELL = 2.5, n = Math.ceil((HALF * 2) / CELL) + 1, PALS = LANDS.map((l) => colors(l.ground));
  const H = new Float32Array(n * n), D = new Float32Array(n * n);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const x = -HALF + i * CELL, z = -HALF + j * CELL, d = roadDist(x, z); D[j * n + i] = d; H[j * n + i] = heightOf(x, z, d); }
  const pos = new Float32Array(n * n * 3), col = new Float32Array(n * n * 3), idx = [], a = new THREE.Color(), b = new THREE.Color();
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const k = j * n + i, x = -HALF + i * CELL, z = -HALF + j * CELL, h = H[k], d = D[k]; pos.set([x, h, z], k * 3);
    const hx = H[j * n + Math.min(n - 1, i + 1)] - H[j * n + Math.max(0, i - 1)], hz = H[Math.min(n - 1, j + 1) * n + i] - H[Math.max(0, j - 1) * n + i], slope = Math.hypot(hx, hz) / (CELL * 2);
    const sh = shoreAt(x, z), nz = noise(x * 0.09, z * 0.09), dn = noise(x * 0.05 + 9, z * 0.05), [w, dw] = nearest(x, z);
    tint(BASE, a, sh, d, nz, slope, h, dn); tint(PALS[w], b, sh, d, nz, slope, h, dn); a.lerp(b, smooth(54, 26, dw + (nz - 0.5) * 14)); col.set([a.r, a.g, a.b], k * 3);
    if (i < n - 1 && j < n - 1) idx.push(k, k + n, k + 1, k + 1, k + n, k + n + 1);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
  const m = new THREE.Mesh(g, sand('cground', 0.02)); m.receiveShadow = true; return m;
}
function roads() {
  const g = new THREE.Group(), c = new THREE.Color(), mats = [1, 2].map((order) => sand(`cpath${order}`, 0.012, { polygonOffset: true, polygonOffsetFactor: -order, polygonOffsetUnits: -6 * order }));
  const strip = (pts, wide, lift, color, order) => {
    const pos = [], col = [], idx = [], r = new Route(pts), n = Math.ceil(r.len / 1.2); c.set(color);
    for (let q = 0; q <= n; q++) {
      const { p, d } = r.at((q / n) * r.len), side = V(-d.z, 0, d.x), s = (q / n) * r.len;
      for (let u = 0; u <= 8; u++) { const v = u / 4 - 1, w = v * wide * (1 + (noise(s * 0.3 + pts[0].x, v > 0 ? 40 : 0) - 0.5) * 0.3); pos.push(p.x + side.x * w, GROUND + lift, p.z + side.z * w); col.push(c.r, c.g, c.b); if (q < n && u < 8) { const k = q * 9 + u; idx.push(k, k + 9, k + 1, k + 1, k + 9, k + 10); } }
    }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); geo.setIndex(idx); geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, mats[order - 1]); m.receiveShadow = true; m.renderOrder = order; g.add(m);
  };
  const disc = (x, z, r, lift, color, order) => { const geo = new THREE.CircleGeometry(r, 48).rotateX(-Math.PI / 2), cc = new THREE.Color(color), cols = []; for (let i = 0; i < geo.attributes.position.count; i++) cols.push(cc.r, cc.g, cc.b); geo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3)); const m = new THREE.Mesh(geo, mats[order - 1]); m.position.set(x, GROUND + lift, z); m.receiveShadow = true; m.renderOrder = order; g.add(m); };
  for (const e of EDGES) { strip(e.route.pts, 5.1, 0.07, BASE.verge.getStyle(), 1); strip(e.route.pts, 3.9, 0.12, BASE.path.getStyle(), 2); }
  disc(0, 0, SQUARE + 1.3, 0.07, '#e6b96c', 1); disc(0, 0, SQUARE, 0.12, '#fff0c8', 2);
  ARENA.forEach(([x, z], i) => { disc(x, z, ARENA_R + 1.2, 0.07, LANDS[i].ground.verge, 1); disc(x, z, ARENA_R, 0.12, LANDS[i].ground.path, 2); });
  return g;
}
/** Trees, rocks and flowers: around each arena those of its island, palms on the rest. */
function plants(scene) {
  const r = makeRng(99), taken = [], add = (list, x, z, size, rad) => { if (!list || shoreAt(x, z) < 9 || roadDist(x, z) < 6.5 + rad || taken.some(([tx, tz, tr]) => Math.hypot(tx - x, tz - z) < tr + rad)) return; taken.push([x, z, rad]); list.push([x, heightOf(x, z, roadDist(x, z)) - 0.1, z, r() * 6.283, size]); };
  const place = (geos, spots) => geos.forEach((geo, k) => {
    if (!spots[k].length) return; const m = new THREE.InstancedMesh(geo, k < 2 ? paintTwoSided : paint, spots[k].length), o = new THREE.Object3D();
    spots[k].forEach(([x, y, z, rot, s], i) => { o.position.set(x, y, z); o.rotation.y = rot; o.scale.setScalar(s); o.updateMatrix(); m.setMatrixAt(i, o.matrix); });
    m.castShadow = m.receiveShadow = true; scene.add(m);
  });
  const any = (k) => k[Math.floor(r() * k.length)];
  ARENA.forEach(([ax, az], i) => {
    const geos = PLANTS[LANDS[i].plants](), spots = geos.map(() => []), mine = (x, z) => nearest(x, z)[0] === i && Math.hypot(x, z) > 30;
    const around = (n, r0, r1, kinds, size, rad) => { for (let k = 0; k < n * 6 && kinds.reduce((s, q) => s + (spots[q]?.length ?? 0), 0) < n; k++) { const a = r() * 6.283, d = r0 + r() * (r1 - r0), x = ax + Math.cos(a) * d, z = az + Math.sin(a) * d; if (mine(x, z)) add(spots[any(kinds)], x, z, size(), rad); } };
    around(24, 15, 46, [0, 1], () => 0.8 + r() * 0.5, 2.4); around(7, 14, 40, [2, 3], () => 1 + r() * 1.6, 2); around(16, 13, 40, [4], () => 0.7 + r() * 0.7, 1);
    for (let k = 0; k < 22 && geos.length > 6; k++) { const a = r() * 6.283, d = ARENA_R + 1.8 + r() * 2.5, x = ax + Math.cos(a) * d, z = az + Math.sin(a) * d; if (roadDist(x, z) > 0.8 && roadDist(x, z) < 6 && shoreAt(x, z) > 6) spots[5 + (k % 2)].push([x, GROUND, z, r() * 6, 0.8 + r() * 0.5]); }
    place(geos, spots);
  });
  const geos = PLANTS.palms(), spots = geos.map(() => []);
  for (let k = 0; k < 1500; k++) { const x = (r() * 2 - 1) * 180, z = (r() * 2 - 1) * 180; if (nearest(x, z)[1] < 44) continue; const u = r(); add(spots[u < 0.4 ? (r() < 0.5 ? 0 : 1) : u < 0.55 ? (r() < 0.5 ? 2 : 3) : 4], x, z, 0.8 + r() * 0.5, u < 0.4 ? 2.4 : 1.4); }
  for (const e of EDGES) for (let s = 4; s < e.route.len - 6; s += 3.4) for (const side of [-1, 1]) if (r() < 0.45) { const { p, d } = e.route.at(s), w = side * (6.4 + r() * 1.6), x = p.x - d.z * w, z = p.z + d.x * w; if (roadDist(x, z) > 5.6 && nearest(x, z)[1] > 30) spots[5 + (r() < 0.5 ? 0 : 1)].push([x, GROUND, z, r() * 6, 0.8 + r() * 0.5]); }
  place(geos, spots);
}

// ---------- signs ----------
const SVGS = {
  coin: '<circle cx="12" cy="12" r="9" fill="#ffd15a" stroke="#fff" stroke-width="2.4"/><text x="12" y="16.5" font-size="12" text-anchor="middle" fill="#8a5a22" font-family="Lilita One">5</text>',
  clock: '<circle cx="12" cy="12" r="9" fill="#fffaf0" stroke="#fff" stroke-width="2.4"/><path d="M12 6v6l4 2" stroke="#5a3418" stroke-width="2.4" fill="none" stroke-linecap="round"/>',
  book: '<path d="M3 6c3-1.5 6-1.5 9 0v13c-3-1.5-6-1.5-9 0zM21 6c-3-1.5-6-1.5-9 0v13c3-1.5 6-1.5 9 0z" fill="#fff" stroke="#fff" stroke-width="1.5" stroke-linejoin="round"/><path d="M5.5 9.5c1.5-.5 3-.5 4.5 0M5.5 12.5c1.5-.5 3-.5 4.5 0M14 9.5c1.5-.5 3-.5 4.5 0" stroke="#9a3f5f" stroke-width="1.3"/>',
  bars: '<path d="M4 20h16" stroke="#fff" stroke-width="2.2" stroke-linecap="round"/><rect x="5" y="11" width="3.6" height="8" rx="1" fill="#fff"/><rect x="10.2" y="5" width="3.6" height="14" rx="1" fill="#ffd15a"/><rect x="15.4" y="9" width="3.6" height="10" rx="1" fill="#fff"/>',
  dots: '<g fill="#fff"><circle cx="6.5" cy="7" r="2.6"/><circle cx="6.5" cy="14" r="2.6"/><circle cx="13" cy="7" r="2.6"/><circle cx="13" cy="14" r="2.6"/><circle cx="19" cy="10.5" r="2.6" fill="#ffd15a"/></g>',
};
const svgImage = (sym) => new Promise((res) => { const im = new Image(); im.onload = () => res(im); im.onerror = () => res(null); im.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="100" height="100">${SVGS[sym]}</svg>`)}`; });
function roundRect(x, X, Y, w, h, r) { x.beginPath(); x.moveTo(X + r, Y); x.arcTo(X + w, Y, X + w, Y + h, r); x.arcTo(X + w, Y + h, X, Y + h, r); x.arcTo(X, Y + h, X, Y, r); x.arcTo(X, Y, X + w, Y, r); x.closePath(); }
const MEDAL_COLORS = ['#ffc93a', '#dfe6ee', '#e8a46a'];
/** One arm of a fingerpost: an arrow-shaped board with a symbol, a big name and a small line. */
async function drawSign(tex, { title, sub, color, sym, locked, medals = [], point }) {
  const c = tex.image, x = c.getContext('2d'), W = c.width, H = c.height, tip = 70, im = SVGS[sym] ? await svgImage(sym) : null; x.clearRect(0, 0, W, H);
  const shape = (inset) => { const l = point === 'left' ? tip : 0, r = point === 'right' ? W - tip : W; x.beginPath(); x.moveTo(l + inset, inset); x.lineTo(r - inset, inset); if (point === 'right') x.lineTo(W - inset * 1.4, H / 2); x.lineTo(r - inset, H - inset); x.lineTo(l + inset, H - inset); if (point === 'left') x.lineTo(inset * 1.4, H / 2); x.closePath(); };
  shape(4); x.fillStyle = '#8a5a33'; x.fill(); shape(16); x.fillStyle = locked ? '#e6dcc6' : '#fff4d8'; x.fill();
  const cx = (point === 'left' ? tip : 0) + 104; x.fillStyle = locked ? '#b8ab92' : color; x.beginPath(); x.arc(cx, H / 2, 70, 0, 7); x.fill();
  if (im) x.drawImage(im, cx - 56, H / 2 - 56, 112, 112);
  else { x.fillStyle = '#fff'; x.font = `${sym.length > 2 ? 54 : sym.length > 1 ? 66 : 94}px "Lilita One"`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(sym, cx, H / 2 + 6); }
  const upright = point === 'up' || point === 'down', tx = cx + 92, room = (point === 'right' ? W - tip : W) - tx - 26 - (medals.length ? 40 : 0) - (upright ? 90 : 0) - (locked && !upright ? 60 : 0);
  x.textAlign = 'left'; x.textBaseline = 'alphabetic'; x.fillStyle = locked ? '#9a8a70' : '#5a3418';
  let fs = 70; x.font = `${fs}px "Lilita One"`; while (x.measureText(title).width > room && fs > 30) x.font = `${(fs -= 2)}px "Lilita One"`; x.fillText(title, tx, H / 2 - 2);
  fs = 40; x.font = `800 ${fs}px Nunito`; while (x.measureText(sub).width > room && fs > 20) x.font = `800 ${(fs -= 2)}px Nunito`; x.fillStyle = locked ? '#a5173a' : '#8a5a30'; x.fillText(sub, tx, H / 2 + 50);
  if (upright) { x.save(); x.translate(W - 58, H / 2); if (point === 'down') x.rotate(Math.PI); x.fillStyle = locked ? '#b8ab92' : color; x.beginPath(); x.moveTo(0, -46); x.lineTo(34, -4); x.lineTo(13, -4); x.lineTo(13, 42); x.lineTo(-13, 42); x.lineTo(-13, -4); x.lineTo(-34, -4); x.closePath(); x.fill(); x.restore(); }
  medals.forEach((m, k) => { const mx = upright ? W - 132 : (point === 'right' ? W - tip : W) - 46, my = 40 + k * 30; x.fillStyle = MEDAL_COLORS[m] ?? '#efe2c0'; x.beginPath(); x.arc(mx, my, 11, 0, 7); x.fill(); x.lineWidth = 4; x.strokeStyle = m === null ? '#d4bf90' : '#8a5a33'; x.stroke(); });
  if (locked) { const lx = upright ? W - 130 : (point === 'right' ? W - tip : W) - 70; x.fillStyle = '#a5173a'; roundRect(x, lx - 26, H - 92, 52, 44, 8); x.fill(); x.strokeStyle = '#a5173a'; x.lineWidth = 9; x.beginPath(); x.arc(lx, H - 92, 16, Math.PI, 0); x.stroke(); }
  tex.needsUpdate = true;
}
function signTexture() { const c = document.createElement('canvas'); c.width = 900; c.height = 240; const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8; return tex; }
/** Which way the dragon looks when it comes to a fork. */
const arriving = (id) => (id === 'sq' ? V(0, 0, -1) : into(id).route.at(1e9).d);
/** One fingerpost at each fork, in the gap between the roads, with a board for every road. */
function fingerpost(id) {
  const ways = out(id), inc = arriving(id), r = V(-inc.z, 0, inc.x), here = id === 'sq' ? V(0, FLOOR, RING) : V(NODES[id][0], FLOOR, NODES[id][1]);
  let best = -1, at = null;
  for (let ahead = 5; ahead <= 8 && id !== 'sq'; ahead += 1.5) for (let side = -4; side <= 4; side += 0.5) { const q = here.clone().addScaledVector(inc, ahead).addScaledVector(r, side), d = Math.min(...ways.map((e) => Math.min(...e.route.pts.slice(0, 20).map((p) => p.distanceTo(q))))) - Math.abs(side) * 0.15; if (d > best) { best = d; at = q; } }
  const g = new THREE.Group(); g.position.copy(at ?? V(0, GROUND, 4.4)); g.position.y = GROUND; g.rotation.y = yawOf(inc.x, inc.z);
  const arms = ways.map((e) => { const d = e.route.at(25).p.sub(here).setY(0).normalize(), side = d.dot(r), ahead = d.dot(inc); return { e, side, point: ahead < -0.5 ? 'down' : Math.abs(side) < 0.45 ? 'up' : side < 0 ? 'left' : 'right' }; }).sort((a, b) => a.side - b.side);
  const n = arms.length, k = new Kit(); k.cyl(0.2, 0.26, 1.6 + n * 1.45, '#8a5a33', { seg: 9, low: '#5f3d22' }).ball(0.3, '#ffd15a', { p: [0, 1.6 + n * 1.45, 0], seg: 10, rows: 7, low: '#e0922a' }); g.add(k.mesh(paint));
  const boards = arms.map((a, j) => {
    const tex = signTexture(), m = new THREE.Mesh(new THREE.PlaneGeometry(4.5, 1.2), new THREE.MeshBasicMaterial({ map: tex, transparent: true })), sh = (a.point === 'left' ? -1 : a.point === 'right' ? 1 : 0) * (id === 'sq' ? 0.9 : 1.6);
    m.position.set(sh, 1.4 + n * 1.45 - j * 1.45, 0.3); g.add(m); return { ...a, tex };
  });
  return { id, g, boards };
}
function lockFence(edge) {
  const f = new Kit(); for (const x of [-4.3, 4.3]) f.cyl(0.13, 0.15, 1.4, '#8a5a33', { p: [x, 0, 0], seg: 7, low: '#5f3d22' }); for (const y of [0.55, 1.05]) f.box(8.8, 0.18, 0.14, '#c98f52', { p: [0, y, 0], low: '#8a5a33' });
  f.round(0.8, 0.66, 0.3, 0.08, '#a5173a', { p: [0, 0.82, 0.12], low: '#6a0f24' }).add(new THREE.TorusGeometry(0.26, 0.08, 6, 14, Math.PI), '#9aa8b8', { p: [0, 1.15, 0.12] });
  const fence = f.mesh(paint), q = edge.route.at(fenceAt(edge)); fence.position.set(q.p.x, GROUND, q.p.z); fence.rotation.y = yawOf(q.d.x, q.d.z); return fence;
}
const fenceAt = (e) => (e.from === 'sq' ? 6 : 11);
/** A warm-up gate: a barrier in the colours of the island's monster, with its number. One easy sum lifts it. */
function gate(edge, s, num, pal) {
  const g = new THREE.Group(), { p, d } = edge.route.at(s), k = new Kit();
  for (const x of [-4.4, 4.4]) k.cyl(0.24, 0.3, 2.3, pal.foot, { p: [x, 0, 0], seg: 10, low: pal.footLow }).ball(0.36, pal.horn, { p: [x, 2.4, 0], seg: 12, rows: 8, low: pal.hornLow });
  g.add(k.mesh(paint));
  const arm = new THREE.Group(); arm.position.set(-4.4, 1.75, 0); g.add(arm);
  const b = new Kit(); for (let i = 0; i < 8; i++) b.box(1.08, 0.36, 0.3, i % 2 ? '#ffffff' : pal.body, { p: [0.62 + i * 1.08, -0.18, 0], low: i % 2 ? '#e8dcc8' : pal.low }); arm.add(b.mesh(paint));
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); x.fillStyle = '#fff4d8'; x.beginPath(); x.arc(64, 64, 58, 0, 7); x.fill(); x.lineWidth = 10; x.strokeStyle = pal.body; x.stroke(); x.fillStyle = '#5a3418'; x.font = '78px "Lilita One"'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(String(num), 64, 70);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; const tag = new THREE.Mesh(new THREE.CircleGeometry(0.62, 28), new THREE.MeshBasicMaterial({ map: tex })); tag.position.set(4.4, 0.35, 0.2); arm.add(tag);
  g.position.set(p.x, GROUND, p.z); g.rotation.y = yawOf(d.x, d.z); return { g, arm, s, tag: { c, tex, num, pal }, open: false };
}
function flags(x0, z0, pal, skip) {
  const k = new Kit();
  for (let i = 0; i < 9; i++) {
    const a = skip + 0.62 + (i / 8) * (Math.PI * 2 - 1.24), x = x0 + Math.cos(a) * (ARENA_R + 0.6), z = z0 + Math.sin(a) * (ARENA_R + 0.6);
    k.cyl(0.07, 0.09, 4.2, '#fff4d8', { p: [x, GROUND, z], seg: 6, low: '#c9a878' }).tris([[x, GROUND + 4.1, z], [x, GROUND + 3.1, z], [x + Math.cos(a + 1.57) * 1.3, GROUND + 3.6, z + Math.sin(a + 1.57) * 1.3]], i % 2 ? pal.horn : pal.body, { low: i % 2 ? pal.hornLow : pal.low });
  }
  return k.mesh(paintTwoSided);
}

// ---------- the big dragons ----------
// Each one wears the colours of its island's friendly monster (src/stops.js), something from the dragon wardrobe, and often one thing of its own.
const LOOKS = [
  { hat: 'daisy', extra: 'leaves' }, { neck: 'garland', extra: 'spots' }, { hat: 'strawhat', extra: 'freckles' }, { neck: 'bell', extra: 'lava' }, { hat: 'sailor' }, { hat: 'cupcake', extra: 'sprinkles' },
  { hat: 'headlamp', extra: 'gems' }, { hat: 'pirate', neck: 'goldcoins' }, { hat: 'detective', extra: 'question' }, { hat: 'woolly', neck: 'scarf' }, { neck: 'shells', extra: 'fins' }, { neck: 'crystals', extra: 'crystal' },
  { hat: 'propeller', neck: 'tape' }, { hat: 'ladybird', extra: 'flowers' }, { face: 'starglasses', extra: 'stars' }, { hat: 'feather', neck: 'medal', extra: 'band' }, { neck: 'watch', extra: 'clockhat' }, { hat: 'storybook' },
];
function star(r, depth) { const s = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2 - Math.PI / 2, q = i % 2 ? r * 0.45 : r; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * q, -Math.sin(a) * q); } return new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false }).translate(0, 0, -depth / 2); }
function extra(dr, kind, P) {
  const k = new Kit(), body = new Kit();
  if (kind === 'leaves') for (const s of [-1, 0, 1]) k.ball(0.22, '#63b52f', { p: [s * 0.26, 1.62 - Math.abs(s) * 0.1, 0.25], s: [0.7, 1.5, 0.5], r: [0, 0, -s * 0.6], low: '#34701a', seg: 8, rows: 6 });
  if (kind === 'spots') for (const [x, y, z, r] of [[-0.62, 1.05, -0.5, 0.16], [0.66, 0.95, -0.45, 0.13], [0.15, 1.42, -0.35, 0.15], [-0.3, 1.45, 0.2, 0.12], [0.75, 0.55, 0.2, 0.14]]) k.ball(r, P.low, { p: [x, y, z], s: [1, 1, 0.5], seg: 8, rows: 6 });
  if (kind === 'freckles') for (const s of [-1, 1]) for (const [x, y] of [[0.6, 0.5], [0.7, 0.4], [0.52, 0.38]]) k.ball(0.04, P.low, { p: [s * x, y, -0.76], seg: 6, rows: 4 });
  if (kind === 'lava') { for (let i = 0; i < 5; i++) k.add(new THREE.ConeGeometry(0.17 - i * 0.015, 0.55 - i * 0.05, 5), i % 2 ? '#ffb53a' : '#ff6a2b', { p: [0, 1.55 - i * 0.12, -0.25 + i * 0.27], r: [0.3 + i * 0.25, 0, 0], low: '#b43018', flat: true }); for (const [x, y, z] of [[0.82, 1.2, 0.55], [-0.85, 1.0, 0.5], [0.7, 0.75, 0.75]]) body.ball(0.13, '#ffb53a', { p: [x, y, z], seg: 7, rows: 5, low: '#ff6a2b' }); }
  if (kind === 'sprinkles') { const cols = ['#f2385a', '#2ab0d8', '#ffd23a', '#63b52f', '#9a5fd0']; for (let i = 0; i < 16; i++) { const a = i * 2.4, u = 0.25 + (i % 4) * 0.12; body.box(0.2, 0.07, 0.07, cols[i % 5], { centered: true, p: [Math.sin(a) * 0.98 * Math.sin(u * 3), 0.8 + (i % 4) * 0.22, Math.cos(a) * 0.81], r: [0, a, i], low: cols[i % 5] }); } }
  if (kind === 'crystal' || kind === 'gems') { const [c, l] = kind === 'gems' ? ['#ffb0dc', '#b85f9a'] : ['#8fe0e8', '#3a8fb8']; for (const [x, h, r] of [[0, 0.8, 0], [-0.36, 0.56, 0.4], [0.36, 0.56, -0.4]]) (kind === 'gems' ? body : k).add(new THREE.ConeGeometry(0.17, h, 5), c, kind === 'gems' ? { p: [x * 0.8, 1.9 + h / 2, 0.55], r: [-0.5, 0, r], flat: true, low: l } : { p: [x, 1.55 + h / 2, 0.15], r: [0, 0, r], flat: true, low: l }); }
  if (kind === 'question') { body.add(new THREE.TorusGeometry(0.2, 0.07, 6, 14, Math.PI * 1.4), '#ffffff', { p: [0, 1.28, -0.98], r: [0, 0, -0.65], low: '#c8c0e8' }).cyl(0.07, 0.07, 0.16, '#ffffff', { p: [0.03, 0.98, -0.98], seg: 8 }).ball(0.08, '#ffffff', { p: [0.03, 0.84, -0.98], seg: 8, rows: 6 }); }
  if (kind === 'fins') for (let i = 0; i < 4; i++) body.add(new THREE.ConeGeometry(0.2, 0.5, 4), i % 2 ? P.horn : P.foot, { p: [0, 2.0 - i * 0.18, 0.2 + i * 0.3], r: [0.5 + i * 0.3, 0, 0], low: i % 2 ? P.hornLow : P.footLow, flat: true });
  if (kind === 'flowers') for (const [x, y, z, c] of [[0.8, 1.3, 0.45, '#ff7d9b'], [-0.85, 1.15, 0.4, '#ffd23a'], [0.55, 1.7, 0.6, '#ffffff'], [-0.5, 1.75, 0.55, '#ff7d9b']]) { for (let p = 0; p < 5; p++) { const a = (p / 5) * 6.283; body.ball(0.07, c, { p: [x + Math.cos(a) * 0.09, y + Math.sin(a) * 0.09, z], seg: 6, rows: 4 }); } body.ball(0.06, '#e0922a', { p: [x, y, z + 0.03], seg: 6, rows: 4 }); }
  if (kind === 'stars') { k.add(star(0.34, 0.12), '#ffd84a', { p: [0, 1.75, 0.1], low: '#e0922a' }); for (const [x, y, z] of [[0.9, 1.3, 0.5], [-0.9, 1.4, 0.45], [0.6, 0.8, 0.85], [-0.4, 1.8, 0.6]]) body.add(star(0.16, 0.06), '#ffd84a', { p: [x, y, z], r: [0, x > 0 ? 1.3 : -1.3, 0], low: '#e0922a' }); }
  if (kind === 'band') { k.add(new THREE.TorusGeometry(0.93, 0.11, 8, 28).rotateX(Math.PI / 2), '#f2385a', { p: [0, 1.0, 0.05], r: [-0.25, 0, 0], low: '#a5173a' }); body.cyl(0.07, 0.07, 1.9, '#5b6f80', { centered: true, p: [0, 1.25, -0.98], r: [0, 0, Math.PI / 2], seg: 8 }); for (const s of [-1, 1]) body.cyl(0.32, 0.32, 0.22, '#33414f', { centered: true, p: [s * 0.85, 1.25, -0.98], r: [0, 0, Math.PI / 2], seg: 14, low: '#1f2a33' }); }
  if (kind === 'clockhat') { k.cyl(0.5, 0.5, 0.16, '#ffd15a', { centered: true, p: [0, 1.72, 0.1], r: [-0.9, 0, 0], seg: 20, low: '#c98a28' }).cyl(0.42, 0.42, 0.18, '#fffaf0', { centered: true, p: [0, 1.73, 0.09], r: [-0.9, 0, 0], seg: 20, low: '#fffaf0' }); k.group({ p: [0, 1.73, 0.09], r: [-0.9 + Math.PI / 2, 0, 0] }, () => { k.box(0.06, 0.3, 0.06, '#1f93b2', { p: [0, 0, 0.1] }); k.box(0.22, 0.06, 0.06, '#f0602a', { p: [0.1, 0, 0.1] }); }); }
  if (k.pos.length) dr.head.add(k.mesh(paint)); if (body.pos.length) dr.body.add(body.mesh(paint));
}
const PAL = MONSTERS.map(({ body, low, horn, hornLow, foot, footLow }) => ({ body, low, horn, hornLow, foot, footLow }));
function bigDragon(i) {
  const P = PAL[i], { extra: own, ...wear } = LOOKS[i], d = new Dragon();
  d.paint({ main: P.body, low: P.low, light: new THREE.Color(P.body).lerp(new THREE.Color('#ffffff'), 0.35).getStyle(), wing: P.foot, wingLow: P.footLow, spot: P.horn });
  d.setEgg(false); d.wear(wear); if (own) extra(d, own, P); Object.assign(d, { size: 1.8, wantSize: 1.8, wings: 1, wingsNow: 1 }); return d;
}
const medalSvg = (m) => { const [c, l] = [['#ffc93a', '#c9821c'], ['#e8eef4', '#8a98a8'], ['#e8a46a', '#a5582a']][m]; return `<svg viewBox="0 0 76 92" aria-hidden="true"><path d="M20 0h14l8 30H28zM42 0h14L48 30H34z" fill="#1f93b2"/><path d="M34 0h8l-4 30z" fill="#f2385a"/><circle cx="38" cy="58" r="30" fill="${c}" stroke="${l}" stroke-width="5"/><path d="M38 40l5.3 11 12 1.4-8.9 8.2 2.4 11.8L38 66.5l-10.8 6 2.4-11.9-8.9-8.2 12-1.4z" fill="#fff" opacity=".85"/></svg>`; };
const HAND = '<svg viewBox="-110 -110 220 220" width="220" height="220"><g fill="#fff" stroke="#f0602a" stroke-width="5" stroke-linejoin="round"><path d="M0 -102 L22 -74 L9 -74 L9 -56 L-9 -56 L-9 -74 L-22 -74 Z"/><path d="M0 102 L22 74 L9 74 L9 56 L-9 56 L-9 74 L-22 74 Z"/><path d="M-102 0 L-74 22 L-74 9 L-56 9 L-56 -9 L-74 -9 L-74 -22 Z"/><path d="M102 0 L74 22 L74 9 L56 9 L56 -9 L74 -9 L74 -22 Z"/></g><circle r="44" fill="none" stroke="#fff" stroke-width="5" stroke-dasharray="10 9" opacity=".9"/><g class="hand"><path d="M-6 6 v-34 a8 8 0 0 1 16 0 v22 a8 8 0 0 1 14 2 a8 8 0 0 1 14 4 v22 c0 18 -12 30 -28 30 h-6 c-12 0 -20 -8 -26 -18 l-12 -20 a8 8 0 0 1 13 -9 z" fill="#fff4d8" stroke="#5a3418" stroke-width="5" stroke-linejoin="round"/></g></svg>';
const MAP = '<svg viewBox="0 0 24 24" fill="none" stroke="#11607a" stroke-width="2.2" stroke-linejoin="round"><path d="M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2z"/><path d="M9 4v14M15 6v14"/></svg>';

const ROAD_W = 3.6, STAND = 4.6; // how far from the path's middle the dragon may go, and how far before a gate it stops
/** One visit to Challenge Island. The land is built once per visit; the game lends its scene, camera, dragon and child. */
export class ChallengeRun {
  constructor(game) {
    this.game = game; const scene = game.scene; scene.add(ground(), roads()); plants(scene);
    // The square: a stone plinth for the crown dragon, and a flag for every big dragon that shows its medal.
    const plinth = new Kit(); plinth.cyl(3.4, 3.8, 1.0, '#e8dcc8', { p: [0, GROUND, 0], seg: 28, low: '#b8a890' }).cyl(3.45, 3.45, 0.14, '#ffd15a', { p: [0, GROUND + 0.92, 0], seg: 28, low: '#c98a28' });
    for (const x of [0, 0.9, -0.9]) plinth.box(0.8, 0.25, 0.7, '#e8dcc8', { p: [x * 1.2, GROUND, 4.1 - Math.abs(x) * 0.1], low: '#b8a890' }); scene.add(plinth.mesh(paint));
    this.posts = ROADS.flatMap((r, q) => { const isles = r.forks.flatMap((f) => f.isles), a0 = deg(r.at) + 0.45, a1 = deg(ROADS[(q + 1) % 3].at + (q === 2 ? 360 : 0)) - 0.45; return isles.map((i, n) => {
      const a = a0 + ((n + 0.5) / isles.length) * (a1 - a0), x = Math.cos(a) * (SQUARE + 0.7), z = Math.sin(a) * (SQUARE + 0.7), k = new Kit(), P = PAL[i];
      k.cyl(0.09, 0.12, 3.2, '#8a5a33', { p: [x, GROUND, z], seg: 7, low: '#5f3d22' }).tris([[x, GROUND + 3.1, z], [x, GROUND + 2.3, z], [x + Math.cos(a + 1.57) * 1.1, GROUND + 2.7, z + Math.sin(a + 1.57) * 1.1]], P.body, { low: P.low }); scene.add(k.mesh(paintTwoSided));
      const medal = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.1, 18).rotateX(Math.PI / 2), new THREE.MeshLambertMaterial({ color: '#ffc93a', emissive: '#4a3000' })); medal.position.set(x, GROUND + 3.5, z); medal.rotation.y = a + Math.PI / 2; medal.visible = false; scene.add(medal); return [i, medal];
    }); }).sort((a, b) => a[0] - b[0]).map(([, m]) => m);
    this.fingers = Object.keys(NODES).map((id) => { const f = fingerpost(id); scene.add(f.g); return f; });
    this.fences = EDGES.map((e) => { const f = lockFence(e); scene.add(f); return f; });
    this.bosses = ARENA.map(([x, z], i) => {
      const e = into(i), dir = e.route.at(e.route.len - 0.01).d, d = bigDragon(i), P = PAL[i];
      const home = V(x, FLOOR, z).addScaledVector(dir, 3.6); d.group.position.copy(home); d.group.rotation.y = yawOf(-dir.x, -dir.z); scene.add(d.group);
      const stage = new Kit(); stage.cyl(3.3, 3.6, 0.12, P.horn, { p: [home.x, GROUND, home.z], seg: 26, low: P.hornLow }); scene.add(stage.mesh(paint), flags(x, z, P, Math.atan2(-dir.z, -dir.x)));
      // The gates stand on the last stretch before the arena; the dragon talks to the big one from just inside it.
      const entry = e.route.len - ARENA_R, gates = [0.42, 0.63, 0.84].map((f, k) => gate(e, (entry - 6) * f + 3, k + 1, P)); gates.forEach((g) => scene.add(g.g));
      return { d, home, dir, e, gates, stand: e.route.len - 3.4 };
    });
    this.crown = new Dragon(); this.crown.paint('gold'); this.crown.setEgg(false); this.crown.wear({ hat: 'crown', neck: 'medal' }); Object.assign(this.crown, { size: 2.2, wantSize: 2.2, wings: 1 }); this.crown.group.position.set(0, GROUND + 1.06, 0); this.crown.group.rotation.y = Math.PI; scene.add(this.crown.group);
    this.pieces = []; EDGES.forEach((e) => { const p = e.route.pts; for (let i = 0; i + 1 < p.length; i++) this.pieces.push({ e, a: p[i], b: p[i + 1], s: e.route.cum[i], l: e.route.cum[i + 1] - e.route.cum[i] }); });
    this.tweens = []; this.S = { pos: V(0, FLOOR, RING), vel: V(), yaw: 0, face: 0, mode: 'still', ride: false }; this.IN = { e: null, s: 0 }; this.eye = V(0, 60, 260); this.aim = V(0, 0, 0); this.off = [0, 0];
    this.camYaw = 0; this.flying = false; this.busy = true; this.inside = -1; this.cool = 0; this.cardAt = 0; this.T = 0; this.drag = { on: false, id: null, to: null, moved: false };
  }
  get d() { return this.game.save.data; }
  isOpen(i) { return this.d.openAll || this.d.done >= (i + 1) * PER_ISLAND; }
  get best() { return (this.d.challenge ??= { best: {} }).best; }
  allWon() { return LANDS.every((_, i) => this.best[i] !== undefined); }

  /** Draws the signs and medals for what is open and won now, in the language of now. */
  async refresh() {
    const name = (i) => t('lands', {}, i), best = this.best;
    this.fences.forEach((f, n) => { f.visible = !below(EDGES[n]).some((i) => this.isOpen(i)); });
    this.posts.forEach((m, i) => { m.visible = best[i] !== undefined; if (m.visible) m.material.color.set(MEDAL_COLORS[medalOf(best[i])]); });
    this.crown.group.visible = this.allWon();
    try { await document.fonts?.load('40px "Lilita One"'); await document.fonts?.load('800 20px Nunito'); } catch { /* the signs are drawn anyway */ }
    for (const f of this.fingers) for (const b of f.boards) {
      const kids = below(b.e), open = kids.some((i) => this.isOpen(i)), first = kids.find((i) => !this.isOpen(i)), one = typeof b.e.to === 'number', s = one ? null : SIGN[b.e.to];
      const info = one ? { title: name(b.e.to), sub: t('clKinds', {}, b.e.to), color: PAL[b.e.to].body, sym: SYMS[b.e.to] } : { title: t('clRoads', {}, s.name), sub: t('clBosses', { n: kids.length }), color: s.color, sym: s.sym };
      await drawSign(b.tex, { ...info, locked: !open, sub: open ? info.sub : t('clOpens', { land: name(first) }), medals: kids.length > 3 ? [] : kids.map((i) => (best[i] === undefined ? null : medalOf(best[i]))), point: b.point });
    }
  }

  // ---------- the visit, as a script: free walking, and what happens when the dragon gets somewhere ----------
  /** Resolves when the child goes back to the map. */
  async play(go) {
    const g = this.game, ui = g.hud.$('.play'); this.#ui(ui); this.refresh();
    const S = this.S; S.pos.set(0, 40, 120); S.yaw = Math.PI; this.cut = true; this.flying = false; this.inside = -1; this.IN.e = null; this.resetAll();
    await go(this.#fly(V(0, FLOOR, RING), yawOf(0, -1), 10)); this.camYaw = S.yaw;
    const d = this.d; if (!d.challenge.seen) { d.challenge.seen = true; g.save.write(); this.#card(true); await go(g.hud.talk(t('clHello'), t('ready'))); }
    for (;;) {
      this.#free(); const ev = await go(new Promise((r) => { this.happen = r; })); this.happen = null; this.busy = true; this.#controls(false); this.hint(false);
      if (ev.kind === 'map') return;
      if (ev.kind === 'home') await this.#home(go);
      else if (ev.kind === 'land') { await this.#landAtGate(go, ev); await this.#gates(go, ev.i); }
      else if (ev.kind === 'gate') await this.#gates(go, ev.i);
      else if (ev.kind === 'boss') await this.#meet(go, ev.i);
      else if (ev.kind === 'crown') await this.#crownDragon(go);
    }
  }
  #ui(ui) {
    ui.insertAdjacentHTML('beforeend', `<div class="cl-card"><span class="why"></span><h2></h2><p></p></div><button class="round cl-map" aria-label="${t('map')}">${MAP}</button><div class="cl-tools"><button class="cl-home">${t('clHome')}</button><button class="cl-fly">${t('clFly')}</button></div><div class="cl-hint">${HAND}<span>${t('clDrag')}</span></div>`);
    this.card = ui.querySelector('.cl-card'); this.tools = ui.querySelector('.cl-tools'); this.mapBtn = ui.querySelector('.cl-map'); this.hintEl = ui.querySelector('.cl-hint');
    this.tools.querySelector('.cl-fly').onclick = () => { if (this.busy) return; this.game.sound.tap(); this.flying = !this.flying; this.S.ride = this.flying; if (!this.flying) this.#land(); this.#controls(true); };
    this.tools.querySelector('.cl-home').onclick = () => { if (!this.busy) { this.game.sound.tap(); this.happen?.({ kind: 'home' }); } };
    this.mapBtn.onclick = () => { if (!this.busy) { this.game.sound.tap(); this.happen?.({ kind: 'map' }); } };
    const el = this.game.renderer.domElement, ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), plane = new THREE.Plane(V(0, 1, 0), -GROUND);
    const groundAt = (e) => { ndc.set((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2); ray.setFromCamera(ndc, this.game.camera); const o = V(); return ray.ray.intersectPlane(plane, o) ? o : null; };
    const drag = this.drag;
    this.listen = {
      pointerdown: (e) => { if (this.game.mode !== 'challenge' || this.S.mode !== 'free' || this.busy || this.game.paused) return; drag.on = true; drag.id = e.pointerId; drag.to = groundAt(e); },
      pointermove: (e) => { if (drag.on && e.pointerId === drag.id) drag.to = groundAt(e); },
      pointerup: (e) => { if (e.pointerId === drag.id) { drag.on = false; drag.to = null; } },
    };
    this.listen.pointercancel = this.listen.pointerup;
    for (const [n, f] of Object.entries(this.listen)) el.addEventListener(n, f);
  }
  /** Back to how the game was: the buttons and the listeners go. The land stays, for the next visit. */
  stop() {
    if (this.listen) for (const [n, f] of Object.entries(this.listen)) this.game.renderer.domElement.removeEventListener(n, f);
    this.listen = null; for (const e of [this.card, this.tools, this.mapBtn, this.hintEl]) e?.remove(); this.card = this.tools = this.mapBtn = this.hintEl = null; this.happen = null; this.walking = null; this.flight = null; this.busy = true; this.drag.on = false;
  }
  hint(on) { this.hintEl?.classList.toggle('on', on); }
  #free() { const S = this.S; S.vel.set(0, 0, 0); S.mode = 'free'; this.busy = false; this.#controls(true); this.cardAt = 0; if (!this.drag.moved) this.hint(true); }
  #controls(on) {
    const tl = this.tools; if (!tl) return; const fly = tl.querySelector('.cl-fly'), home = tl.querySelector('.cl-home'), show = on && this.game.mode === 'challenge';
    if (tl.classList.contains('on') !== show) tl.classList.toggle('on', show); this.mapBtn.hidden = !show;
    const word = t(this.flying ? 'clLand' : 'clFly'); if (fly.textContent !== word) fly.textContent = word; fly.hidden = this.game.dragon.wings < 1;
    const far = Math.hypot(this.S.pos.x, this.S.pos.z) > 26; if (home.hidden === far) home.hidden = !far;
  }
  /** The card at the top: where the dragon is, or the medals so far. */
  #card(show) {
    const c = this.card; if (!c) return; c.classList.toggle('on', show); if (!show) return;
    const S = this.S, [k, d] = nearest(S.pos.x, S.pos.z), won = Object.keys(this.best).length, why = c.querySelector('.why');
    let pill, title, line, color;
    if (Math.hypot(S.pos.x, S.pos.z) > 26 && d < 46) { const m = this.best[k] === undefined ? null : medalOf(this.best[k]); pill = t('lands', {}, k); title = t('clLives', { boss: BOSSES[k].name }); line = t('clKinds', {}, k) + (m === null ? '' : ` · ${t('clStars', { n: this.best[k], all: ASKS })}`); color = PAL[k].body; }
    else { pill = t('clIsland'); title = t('clWhere'); line = t('clFollow', { n: won, all: LANDS.length }); color = '#f0602a'; }
    if (this.closed && this.T < this.closed.until) ({ pill, title, line, color } = this.closed);
    if (why.textContent !== pill) why.textContent = pill; why.style.background = color; c.querySelector('h2').textContent = title; c.querySelector('p').textContent = line;
  }

  // ---------- moving: the child drags, or the script walks and flies ----------
  #walk(route, from = 0, to = route.len, speed = 8.5) { return new Promise((res) => { this.walking = { route, s: from, to, res, speed }; this.S.mode = 'walk'; }); }
  #walkTo(p, speed = 7) { return this.S.pos.distanceTo(p) > 0.3 ? this.#walk(new Route([this.S.pos.clone(), p.clone()]), 0, undefined, speed) : Promise.resolve(); }
  #fly(to, yaw, high = 26) { const S = this.S; return new Promise((res) => { this.flight = { from: S.pos.clone(), to, t: 0, dur: Math.max(2.2, S.pos.distanceTo(to) / 26), high, res, yaw }; S.ride = true; S.mode = 'fly'; }); }
  #onRoad(x, z) {
    let best = null, bd = 1e9;
    for (const P of this.pieces) { const dx = P.b.x - P.a.x, dz = P.b.z - P.a.z, k = clamp(((x - P.a.x) * dx + (z - P.a.z) * dz) / (dx * dx + dz * dz || 1), 0, 1), qx = P.a.x + dx * k, qz = P.a.z + dz * k, d = Math.hypot(x - qx, z - qz); if (d < bd) { bd = d; best = { e: P.e, s: P.s + P.l * k, q: V(qx, FLOOR, qz), d }; } }
    return best;
  }
  /** What stops the dragon on a road: the fence of a road that isn't open yet, or a warm-up gate that is still down. */
  #blockers(e) {
    const list = []; if (!below(e).some((i) => this.isOpen(i))) list.push({ s: fenceAt(e) - 1.4, kind: 'fence' });
    if (typeof e.to === 'number') this.bosses[e.to].gates.forEach((g, k) => { if (!g.open) list.push({ s: g.s - STAND + 0.2, kind: 'gate', k }); });
    return list;
  }
  #step(to) {
    const S = this.S, IN = this.IN, h = Math.hypot(to.x, to.z); if (h < 4.6) { to.x *= 4.6 / (h || 1); to.z *= 4.6 / (h || 1); } // round the plinth
    const r0 = this.#onRoad(to.x, to.z); if (!inDisc(to.x, to.z) && r0.d > ROAD_W) to.copy(r0.q).add(to.clone().sub(r0.q).setY(0).setLength(ROAD_W));
    const r = this.#onRoad(to.x, to.z);
    if (IN.e === r.e) for (const b of this.#blockers(r.e)) if (IN.s < b.s && r.s >= b.s) { IN.s = Math.min(IN.s, b.s - 0.05); return b; }
    if (r.d < 6) { if (IN.e && IN.e !== r.e && typeof IN.e.to === 'number') this.#reset(IN.e.to, r.e); IN.e = r.e; IN.s = r.s; }
    S.pos.copy(to); return null;
  }
  /** Leaving a boss road closes its gates again, so the warm-ups come back next time. */
  #reset(i, now) { const B = this.bosses[i]; if (now === B.e) return; B.gates.forEach((g) => { if (g.open) { g.open = false; this.#tween(g.arm, 0); } }); }
  resetAll() { this.bosses.forEach((B) => B.gates.forEach((g) => { g.open = false; g.arm.rotation.z = 0; })); }
  #tween(o, to) { this.tweens.push({ o, from: o.rotation.z, to, t: 0 }); }
  #land() { const S = this.S, r = this.#onRoad(S.pos.x, S.pos.z); this.landTo = inDisc(S.pos.x, S.pos.z) ? V(S.pos.x, FLOOR, S.pos.z) : r.q.clone(); this.IN.e = r.e; this.IN.s = r.s; }
  /** Flying over a boss road whose gates are still down: the first closed gate, once the dragon is above it or past it. */
  #gateBelow() {
    const S = this.S, r = this.#onRoad(S.pos.x, S.pos.z);
    for (const [i, B] of this.bosses.entries()) {
      if (!this.isOpen(i)) continue; const k = B.gates.findIndex((g) => !g.open); if (k < 0) continue; const [ax, az] = ARENA[i], g = B.gates[k];
      if (Math.hypot(S.pos.x - ax, S.pos.z - az) < ARENA_R + 6 || (r.e === B.e && r.d < 9 && r.s > g.s - 6)) return { i, k };
    }
    return null;
  }
  /** Each frame of free play: follow the finger (or the arrow keys), and notice gates, big dragons and the crown dragon. */
  #drive(dt) {
    const S = this.S, T = this.T, keys = this.game.keys, drag = this.drag;
    if (this.landTo) { S.vel.set(0, 0, 0); S.pos.lerp(this.landTo, 1 - Math.exp(-5 * dt)); if (S.pos.distanceTo(this.landTo) < 0.05) { S.pos.copy(this.landTo); this.landTo = null; S.ride = false; } return 0; }
    const jy = (keys.has('ArrowUp') || keys.has('w') ? 1 : 0) - (keys.has('ArrowDown') || keys.has('s') ? 1 : 0), jx = (keys.has('ArrowRight') || keys.has('d') ? 1 : 0) - (keys.has('ArrowLeft') || keys.has('a') ? 1 : 0);
    const top = this.flying ? 17 : 8.5, want = V();
    if (jx || jy) { if (!this.held) { this.held = true; this.ref = this.camYaw; } want.copy(fwdOf(this.ref)).multiplyScalar(jy).addScaledVector(rightOf(this.ref), jx).setY(0).normalize().multiplyScalar(top); } else this.held = false;
    if (drag.on && drag.to) { const d = drag.to.clone().sub(S.pos).setY(0), l = d.length(); if (l > 1.4) { want.copy(d).multiplyScalar(Math.min(top, (l - 1) * 2.4) / l); if (!drag.moved && l > 3) { drag.moved = true; this.hint(false); } } }
    S.vel.lerp(want, 1 - Math.exp(-(this.held ? 5 : 8) * dt));
    const from = S.pos.clone();
    if (S.vel.lengthSq() > 0.0004) {
      if (this.flying) { const to = S.pos.clone().addScaledVector(S.vel, dt); if (shoreAt(to.x, to.z) > 14) { S.pos.x = to.x; S.pos.z = to.z; } else S.vel.multiplyScalar(0.5); }
      else {
        // Near the edge of the path, the part of the step that points off it fades away, so the dragon slides along the edge.
        const r = this.#onRoad(S.pos.x, S.pos.z);
        if (!inDisc(S.pos.x, S.pos.z, 1.2) && r.d > ROAD_W - 1.4) { const n = S.pos.clone().sub(r.q).setY(0).normalize(), o = S.vel.dot(n); if (o > 0) S.vel.addScaledVector(n, -o * smooth(ROAD_W - 1.4, ROAD_W - 0.2, r.d)); }
        const b = this.#step(S.pos.clone().addScaledVector(S.vel, dt));
        if (b) { S.vel.set(0, 0, 0); if (b.kind === 'gate') { this.happen?.({ kind: 'gate', i: this.IN.e.to }); return 0; } if (T > this.cool) this.#bump(); }
      }
    }
    if (this.flying) { const g = this.#gateBelow(); if (g) { this.happen?.({ kind: 'land', ...g }); return 0; } }
    const mv = S.pos.clone().sub(from).setY(0), sp = mv.length() / (dt || 0.016);
    if (sp > 0.6) { S.yaw = angLerp(S.yaw, yawOf(mv.x, mv.z), 1 - Math.exp(-6 * dt)); this.camYaw = angLerp(this.camYaw, S.yaw, 1 - Math.exp(-1.1 * dt * Math.min(1, sp / 6))); }
    S.pos.y = lerp(S.pos.y, this.flying ? HIGH : FLOOR, 1 - Math.exp(-3 * dt));
    if (!this.flying && T > this.cool && S.pos.y < FLOOR + 0.5) {
      const k = ARENA.findIndex(([x, z]) => Math.hypot(S.pos.x - x, S.pos.z - z) < ARENA_R - 1.5), crown = this.allWon() && Math.hypot(S.pos.x, S.pos.z) < 7.5;
      if (k >= 0 && this.inside !== k) { this.happen?.({ kind: 'boss', i: k }); return 0; }
      if (crown && this.inside !== 99) { this.happen?.({ kind: 'crown' }); return 0; }
      if (k < 0 && !crown && ARENA.every(([x, z]) => Math.hypot(S.pos.x - x, S.pos.z - z) > ARENA_R + 1) && Math.hypot(S.pos.x, S.pos.z) > 9) this.inside = -1;
    }
    return Math.min(6, sp * 0.75);
  }
  /** A fence: this road opens when its island is finished. */
  #bump() {
    const first = below(this.IN.e).find((i) => !this.isOpen(i)), land = t('lands', {}, first); this.game.dragon.wonder(); this.game.sound.hmm(); this.cool = this.T + 2.5;
    this.closed = { until: this.T + 3, pill: t('clIsland'), title: t('clClosed'), line: t('clClosedSub', { land }), color: '#a5173a' }; this.cardAt = 0;
  }

  // ---------- what happens at the gates and the big dragons ----------
  /** Where the dragon stands to face a big dragon: `at` of the game's own boss (src/main.js #bossMoves) in front of it. */
  #facing(home, dir) { const wide = innerWidth > innerHeight, [x, z] = wide ? [1.9, -7] : [-1.2, -7.5], r = rightOf(yawOf(dir.x, dir.z)), p = home.clone().addScaledVector(r, -x).addScaledVector(dir, z); p.y = FLOOR; return { p, yaw: yawOf(dir.x, dir.z) }; }
  /** Hands the dragon to the game's own way of asking, and takes it back after. */
  #stage(p, yaw, boss = null) { this.#card(false); this.#controls(false); this.hint(false); this.S.pos.copy(p); this.S.yaw = yaw; this.walking = null; this.game.stageAt({ x: p.x, z: p.z, yaw }, boss); }
  #unstage() { const g = this.game; g.unstage(); this.eye.copy(g.camera.position); this.aim.copy(g.camera.position).add(g.camera.getWorldDirection(V()).multiplyScalar(12)); this.off = [...g.off]; this.S.face = 1; this.S.pos.copy(g.dragon.group.position).setY(FLOOR); this.S.mode = 'still'; }
  /** The lessons of an island, mixed, so every big dragon asks about all of its island. */
  #lessons(i) { return shuffle(LESSONS.slice(i * PER_ISLAND, (i + 1) * PER_ISLAND)); }
  /** At the first gate that is down, the child stops steering: the gates and the big dragon follow on their own. */
  async #gates(go, i) {
    const g = this.game, B = this.bosses[i], e = B.e, warm = g.learner.mix(this.#lessons(i), GATES, true); this.IN.e = e;
    for (const [k, gt] of B.gates.entries()) {
      if (gt.open) continue; const stand = e.route.at(gt.s - STAND);
      await go(this.#walkTo(stand.p)); this.#stage(stand.p, yawOf(stand.d.x, stand.d.z));
      await g.sumsHere(go, [warm[k]], { label: () => t('clWarm', { n: k + 1, all: GATES }) }); this.#unstage();
      gt.open = true; this.#tween(gt.arm, 1.45); g.sound.shimmer(); await go(g.wait(0.5));
    }
    await go(this.#walk(e.route, clamp(this.#onRoad(this.S.pos.x, this.S.pos.z).s, 0, e.route.len), e.route.len - ARENA_R + 1)); this.IN.s = e.route.len - ARENA_R + 1;
    return this.#meet(go, i);
  }
  /** Flying over closed gates lands the dragon at the first one, so flying never skips the warm-ups. */
  async #landAtGate(go, { i, k }) {
    const B = this.bosses[i], stand = B.e.route.at(B.gates[k].s - STAND); this.game.hud.cheer(t('clWarmFirst'));
    await go(this.#fly(stand.p.clone(), yawOf(stand.d.x, stand.d.z), 4)); this.flying = false; this.S.ride = false; this.IN.e = B.e; this.IN.s = B.gates[k].s - STAND;
  }
  async #meet(go, i) {
    const g = this.game, B = this.bosses[i], { p, yaw } = this.#facing(B.home, B.dir), name = BOSSES[i].name, land = t('lands', {}, i);
    await go(this.#walkTo(p)); this.#stage(p, yaw, B.d); B.d.jump(); g.sound.shimmer(); await go(g.wait(0.6));
    if (!this.isOpen(i)) { await go(g.hud.talk(t('clNotYet', { boss: name, land }), t('ok'))); this.#unstage(); this.inside = i; this.cool = this.T + 1; return; }
    let r = await this.#fight(go, i); while (r === 'again') r = await this.#fight(go, i);
    this.#unstage(); this.inside = i; this.cool = this.T + 1; this.refresh();
    if (r === 'square') return this.#home(go);
    // Turn round and walk a little way back, so the big dragon is behind and the road is in view.
    const back = B.e.route.reversed(), from = clamp(back.len - this.#onRoad(this.S.pos.x, this.S.pos.z).s, 0, back.len); this.S.yaw += Math.PI; this.camYaw = this.S.yaw;
    await go(this.#walk(back, from, from + 16, 7)); this.IN.e = B.e; this.IN.s = back.len - from - 16; this.camYaw = this.S.yaw;
  }
  /** The big dragon's own sums: warm-ups first if the gates were skipped, then its hardest. Resolves to 'walk', 'square', 'again', or 'no' for not now. */
  async #fight(go, i) {
    const g = this.game, B = this.bosses[i], d = this.d, name = BOSSES[i].name, land = t('lands', {}, i), was = this.best[i];
    if (!(await go(g.hud.talk(was === undefined ? t('clMeet', { boss: name, land, n: ASKS }) : t('clMeetAgain', { best: was, n: ASKS }), t('ready'), t('bossNo'))))) return 'no';
    if (B.gates.some((x) => !x.open)) { await g.sumsHere(go, g.learner.mix(this.#lessons(i), GATES, true), { boss: name, by: B.d, label: (k) => t('clWarm', { n: k + 1, all: GATES }) }); B.gates.forEach((x) => { if (!x.open) { x.open = true; this.#tween(x.arm, 1.45); } }); }
    const stars = await g.sumsHere(go, g.learner.mix(this.#lessons(i), ASKS, false, true, d.done >= MISSING_FROM), { boss: name, by: B.d });
    this.best[i] = Math.max(was ?? 0, stars); const first = was === undefined; if (first) g.earn(payExtra(d, `c${i}`, i)); g.save.write();
    return this.#prize(go, { stars, of: ASKS, was, first, head: first ? t('clWin', { boss: name }) : stars > was ? t('clBest') : t('clWell'), by: B.d, again: true });
  }
  async #prize(go, { stars, of, was, first, head, by, again, crown = false }) {
    const g = this.game, m = medalOf(stars, of); g.sound.fanfare(); g.hud.confetti(); by.jump(); g.dragon.jump(); g.kid.jump(); g.hud.hearts(purse(this.d), first);
    const line = first ? `${t('clStars', { n: stars, all: of })}. ${t('clMedal', {}, m)}` : `${t('clStars', { n: stars, all: of })}. ${t('clYourBest', { n: Math.max(was, stars) })}`;
    return go(g.hud.choose(`<div class="medals">${medalSvg(m)}</div><h2>${head}</h2><p>${line}</p>${crown ? `<button class="main" data-do="pick" data-v="walk">${t('clKeep')}</button>` : `<button class="main" data-do="pick" data-v="walk">${t('clWalk')}</button><button class="quiet" data-do="pick" data-v="square">${t('clSquare')}</button>`}${again ? `<button class="quiet" data-do="pick" data-v="again">${t('again')}</button>` : ''}`));
  }
  /** On the square, once every big dragon has a medal: eight sums of every kind. */
  async #crownDragon(go) {
    const g = this.game, S = this.S, dir = V(-S.pos.x, 0, -S.pos.z).normalize(), { p, yaw } = this.#facing(this.crown.group.position.clone().setY(FLOOR), dir), d = this.d;
    await go(this.#walkTo(p)); this.crownTime = true; this.#stage(p, yaw, this.crown); this.crown.jump(); g.sound.shimmer(); await go(g.wait(0.6));
    let r = 'again';
    while (r === 'again') {
      if (!(await go(g.hud.talk(t('clCrownHi', { n: CROWN_ASKS }), t('ready'), t('bossNo'))))) break;
      const was = d.challenge.crown, stars = await g.sumsHere(go, g.learner.mix(shuffle(LESSONS), CROWN_ASKS, false, true), { boss: t('clCrown'), by: this.crown });
      d.challenge.crown = Math.max(was ?? 0, stars); const first = was === undefined; if (first) g.earn(2 * payExtra(d, 'crown', LANDS.length - 1)); g.save.write();
      r = await this.#prize(go, { stars, of: CROWN_ASKS, was, first, head: first ? t('clChamp') : stars > was ? t('clBest') : t('clWell'), by: this.crown, again: true, crown: true });
    }
    this.#unstage(); this.crownTime = false; this.inside = 99; this.cool = this.T + 1; this.S.yaw += Math.PI; this.camYaw = this.S.yaw;
  }
  /** Fly back to the square: always allowed, never needed. */
  async #home(go) {
    if (this.IN.e && typeof this.IN.e.to === 'number') this.#reset(this.IN.e.to, null);
    this.flying = false; this.S.face = 0; await go(this.#fly(V(0, FLOOR, RING), yawOf(0, -1))); this.IN.e = null; this.camYaw = this.S.yaw; this.inside = -1;
  }

  // ---------- each frame ----------
  /** What moves even while the game asks a sum: gates, the big dragons, the signs. */
  scenery(dt, T) {
    for (let i = this.tweens.length - 1; i >= 0; i--) { const w = this.tweens[i]; w.t = Math.min(1, w.t + dt * 1.6); w.o.rotation.z = lerp(w.from, w.to, 1 - (1 - w.t) ** 3); if (w.t >= 1) this.tweens.splice(i, 1); }
    const asking = this.game.boss?.d, here = this.game.mode === 'challenge', c = this.game.camera.position, pos = this.game.dragon.group.position;
    for (const B of this.bosses) {
      const g = B.d.group.position; B.d.group.visible = !here || Math.hypot(c.x - g.x, c.z - g.z) > 5.5 || c.y > g.y + 9; // never inside the camera
      if (B.d !== asking && g.distanceTo(pos) < 120) B.d.update(dt, T, {});
    }
    if (this.crown.group.visible && this.crown !== asking) this.crown.update(dt, T, {});
    // Signs never stand in front of the camera, nor near the dragon while it is asked a sum.
    for (const f of this.fingers) { const g = f.g.position; f.g.visible = (here ? Math.hypot(c.x - g.x, c.z - g.z) > 7.5 || c.y > 14 : Math.hypot(pos.x - g.x, pos.z - g.z) > 14) && (f.id !== 'sq' || !this.crownTime); }
  }
  update(dt, T) {
    this.T = T; const g = this.game, S = this.S, dragon = g.dragon; let speed = S.mode === 'free' && !this.busy ? this.#drive(dt) : 0;
    if (this.walking) {
      const w = this.walking, dir = Math.sign(w.to - w.s) || 1, step = Math.min(Math.abs(w.to - w.s), w.speed * dt); w.s += dir * step; speed = 6;
      const { p, d } = w.route.at(w.s); S.pos.copy(p); this.ahead = w.route.at(w.s + dir * 9).p; S.yaw = angLerp(S.yaw, yawOf(d.x * dir, d.z * dir), 1 - Math.exp(-8 * dt));
      if (Math.abs(w.to - w.s) < 0.01) { this.walking = null; S.mode = 'still'; w.res(); }
    }
    if (this.flight) {
      const F = this.flight; F.t = Math.min(1, F.t + dt / F.dur); const k = F.t, e = k * k * (3 - 2 * k), p = F.from.clone().lerp(F.to, e);
      p.y = lerp(F.from.y, F.to.y, e) + Math.sin(Math.PI * k) * F.high; S.pos.copy(p); S.yaw = angLerp(S.yaw, k > 0.85 ? F.yaw : yawOf(F.to.x - F.from.x, F.to.z - F.from.z), 1 - Math.exp(-4 * dt));
      if (k >= 1) { this.flight = null; S.ride = this.flying; S.pos.y = this.flying ? HIGH : FLOOR; S.yaw = F.yaw; S.mode = 'still'; F.res(); }
    }
    S.face = damp(S.face, 0, 4, dt);
    const aloft = S.pos.y > FLOOR + 0.8 || !!this.flight; dragon.flying = damp(dragon.flying, aloft ? 1 : 0, 4, dt);
    dragon.group.position.copy(S.pos); dragon.group.rotation.set(0, S.yaw + S.face * (Math.PI - 0.25), 0); dragon.update(dt, T, { speed: aloft ? 0 : speed, turn: 0 }); dragon.group.updateMatrixWorld(true);
    if (g.kid.group.visible) { const r = rightOf(S.yaw), f = fwdOf(S.yaw), kp = S.pos.clone().addScaledVector(r, 2.2).addScaledVector(f, 0.9); kp.y = FLOOR; g.kid.update(dt, T, { speed: aloft ? 0 : speed, ground: spot(kp, S.yaw), seat: { p: dragon.seat.getWorldPosition(V()), q: dragon.seat.getWorldQuaternion(new THREE.Quaternion()) }, riding: S.ride || aloft ? 'now' : false }); }
    if (this.hintEl?.classList.contains('on')) { const v = dragon.group.position.clone().add(V(0, 1.6, 0)).project(g.camera); this.hintEl.style.transform = `translate(${((v.x + 1) / 2) * innerWidth}px, ${((1 - v.y) / 2) * innerHeight}px)`; this.hintEl.style.visibility = S.mode === 'free' && !this.busy ? 'visible' : 'hidden'; }
    if (T > this.cardAt) { this.cardAt = T + 0.4; this.#card(!this.busy || S.mode !== 'still'); }
    this.#controls(!this.busy); this.#look(dt);
  }
  resize() { this.cut = true; }
  #look(dt) {
    const cam = this.game.camera, S = this.S, up = V(0, 1, 0), wide = innerWidth > innerHeight, far = wide ? 1 : 1.25; let e, a;
    if (S.mode === 'fly' && this.flight) { const f = fwdOf(S.yaw), p = this.game.dragon.group.position; e = p.clone().addScaledVector(f, -15 * far).addScaledVector(up, 7); a = p.clone().addScaledVector(f, 10); }
    else if (S.mode === 'walk' && this.walking) { const f = this.ahead && this.ahead.distanceTo(S.pos) > 3 ? this.ahead.clone().sub(S.pos).setY(0).normalize() : fwdOf(S.yaw); e = S.pos.clone().addScaledVector(f, -12.5 * far).addScaledVector(up, 8.2); a = S.pos.clone().addScaledVector(f, 7).addScaledVector(up, 2); }
    else if (S.mode === 'free') { const f = fwdOf(this.camYaw), hi = S.pos.y > FLOOR + 3; e = S.pos.clone().addScaledVector(f, (hi ? -17 : -12) * far).addScaledVector(up, hi ? 6 : 7.6); a = S.pos.clone().addScaledVector(f, 8).addScaledVector(up, hi ? -2 : 2); }
    else { e = this.eye.clone(); a = this.aim.clone(); }
    const k = this.cut ? 1 : 1 - Math.exp(-3 * dt); this.cut = false; this.eye.lerp(e, k); this.aim.lerp(a, k); this.off = this.off.map((v) => lerp(v, 0, k));
    cam.position.copy(this.eye); cam.lookAt(this.aim); cam.setViewOffset(innerWidth, innerHeight, this.off[0], this.off[1], innerWidth, innerHeight);
  }
}

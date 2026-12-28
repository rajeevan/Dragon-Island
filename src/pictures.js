// The pictures for money, length and weight. The same drawing hangs beside the dragon and goes on the printed worksheet.
import { ASKS, GRAPH, bars, money, quad, row, sizes, up, weighings } from './measures.js';

export const WIDE = 1024, HIGH = 900;
const INK = '#5a3418', SOFT = '#cda766', PAPER = '#fffaf0', RED = '#f2385a', BLUE = '#1f93b2', GREEN = '#43891c', ORANGE = '#f0602a', PI = Math.PI;
/** The colours of things to choose from; the buttons have the same. */
export const CHOICE = [['#f2385a', '#a5173a'], ['#1f93b2', '#11607a'], ['#f2a01c', '#b0660c']];
const SPREAD = ['#e8b23a', '#d9a4b8', '#9ab0c0', '#f08a7a', '#7ab8e8', '#f2b25a', '#8ac878']; // 1, 2, 5, 10, 20, 50, 100
const VALUES = [1, 2, 5, 10, 20, 50, 100];

function tools(x) {
  const T = {
    x,
    text(s, cx, cy, size = 60, color = INK, align = 'center') { x.font = `${size}px "Lilita One", sans-serif`; x.textAlign = align; x.textBaseline = 'middle'; x.fillStyle = color; x.fillText(s, cx, cy); },
    line(points, color = INK, wide = 6, dash = []) { x.setLineDash(dash); x.strokeStyle = color; x.lineWidth = wide; x.lineCap = x.lineJoin = 'round'; x.beginPath(); points.forEach((p, i) => x[i ? 'lineTo' : 'moveTo'](...p)); x.stroke(); x.setLineDash([]); },
    box(l, t, w, h, r, fill, edge, wide = 6) { x.beginPath(); x.roundRect(l, t, w, h, r); if (fill) { x.fillStyle = fill; x.fill(); } if (edge) { x.strokeStyle = edge; x.lineWidth = wide; x.stroke(); } },
    disc(cx, cy, r, fill, edge, wide = 6) { x.beginPath(); x.arc(cx, cy, r, 0, PI * 2); if (fill) { x.fillStyle = fill; x.fill(); } if (edge) { x.strokeStyle = edge; x.lineWidth = wide; x.stroke(); } },
    shape(points, fill, edge, wide = 6) { x.beginPath(); points.forEach((p, i) => x[i ? 'lineTo' : 'moveTo'](...p)); x.closePath(); if (fill) { x.fillStyle = fill; x.fill(); } if (edge) { x.strokeStyle = edge; x.lineWidth = wide; x.lineJoin = 'round'; x.stroke(); } },
    /** Jumps over a line, from one number to another. The parts are written above them, never what they are together. */
    hops(y, from, parts, l = 110, r = WIDE - 110) {
      const to = parts.reduce((a, b) => a + b, from), least = 0.2, sum = parts.reduce((a, b) => a + b, 0), raw = parts.map((p) => Math.max(least, p / sum)), all = raw.reduce((a, b) => a + b, 0); let at = l, n = from;
      T.line([[l - 40, y], [r + 40, y]], INK, 8); const mark = (p, v, c = INK) => { T.line([[p, y - 16], [p, y + 16]], INK, 7); T.text(v, p, y + 52, 50, c); };
      parts.forEach((p, i) => { const next = at + (raw[i] / all) * (r - l), mid = (at + next) / 2, c = i % 2 ? BLUE : ORANGE, high = Math.min(100, (next - at) * 0.6); mark(at, n); x.strokeStyle = c; x.lineWidth = 9; x.beginPath(); x.moveTo(at, y - 12); x.quadraticCurveTo(mid, y - high * 1.6, next, y - 12); x.stroke(); T.text(`+${p}`, mid, y - high * 0.8 - 34, 50, c); n += p; at = next; }); return (last) => mark(r, last ?? to);
    },
  };
  return T;
}
/** Eight things from the market, drawn around a middle point. `s` is about half their size. */
const THINGS = [
  (T, s) => { T.x.beginPath(); T.x.ellipse(-s * 0.3, s * 0.15, s * 0.55, s * 0.72, 0, 0, 7); T.x.ellipse(s * 0.3, s * 0.15, s * 0.55, s * 0.72, 0, 0, 7); T.x.fillStyle = '#e8304a'; T.x.fill(); T.line([[0, -s * 0.45], [s * 0.1, -s * 0.9]], '#6d4426', s * 0.12); T.x.beginPath(); T.x.ellipse(s * 0.38, -s * 0.72, s * 0.3, s * 0.14, -0.5, 0, 7); T.x.fillStyle = '#63b52f'; T.x.fill(); },
  (T, s) => { T.disc(0, 0, s * 0.85, '#ffffff', INK, s * 0.07); ['#f2385a', '#ffc93a', '#2f9be0', '#63b52f'].forEach((c, i) => { T.x.beginPath(); T.x.moveTo(0, 0); T.x.arc(0, 0, s * 0.85, i * 1.571, i * 1.571 + 0.9); T.x.fillStyle = c; T.x.fill(); }); T.disc(0, 0, s * 0.2, '#ffffff'); },
  (T, s) => { T.shape([[-s * 0.6, 0], [s * 0.6, 0], [s * 0.42, s * 0.85], [-s * 0.42, s * 0.85]], '#2fb0e0'); T.disc(-s * 0.38, -s * 0.1, s * 0.38, '#ff9fc4'); T.disc(s * 0.38, -s * 0.1, s * 0.38, '#ff9fc4'); T.disc(0, -s * 0.35, s * 0.45, '#ffb8d4'); T.disc(0, -s * 0.82, s * 0.16, '#f2385a'); },
  (T, s) => { T.shape([[-s * 0.9, s * 0.25], [s * 0.9, s * 0.25], [s * 0.55, s * 0.8], [-s * 0.55, s * 0.8]], '#b5713f'); T.line([[0, s * 0.25], [0, -s * 0.9]], '#6d4426', s * 0.1); T.shape([[s * 0.1, -s * 0.85], [s * 0.75, s * 0.1], [s * 0.1, s * 0.1]], '#f2385a'); T.shape([[-s * 0.1, -s * 0.65], [-s * 0.6, s * 0.1], [-s * 0.1, s * 0.1]], '#ffc93a'); },
  (T, s) => { T.box(-s * 0.75, -s * 0.35, s * 1.5, s * 1.15, s * 0.1, '#9a5fd0'); T.box(-s * 0.85, -s * 0.5, s * 1.7, s * 0.35, s * 0.08, '#b98ae8'); T.box(-s * 0.14, -s * 0.5, s * 0.28, s * 1.3, 0, '#ffd54a'); T.disc(-s * 0.28, -s * 0.68, s * 0.2, null, '#ffd54a', s * 0.12); T.disc(s * 0.28, -s * 0.68, s * 0.2, null, '#ffd54a', s * 0.12); },
  (T, s) => { T.x.beginPath(); T.x.ellipse(-s * 0.12, 0, s * 0.68, s * 0.46, 0, 0, 7); T.x.fillStyle = '#ff9d2e'; T.x.fill(); T.shape([[s * 0.42, 0], [s * 0.95, -s * 0.45], [s * 0.95, s * 0.45]], '#f0702a'); T.disc(-s * 0.42, -s * 0.12, s * 0.1, '#3a2115'); T.line([[-s * 0.1, -s * 0.3], [0, 0], [-s * 0.1, s * 0.3]], '#fff0cf', s * 0.09); },
  (T, s) => { for (const [px, py] of [[-0.45, -0.62], [0.45, -0.62]]) T.disc(px * s, py * s, s * 0.24, '#a8693a'); T.disc(0, -s * 0.3, s * 0.52, '#c98a52'); T.x.beginPath(); T.x.ellipse(0, s * 0.48, s * 0.5, s * 0.46, 0, 0, 7); T.x.fillStyle = '#c98a52'; T.x.fill(); T.disc(0, -s * 0.16, s * 0.2, '#f4dcb8'); for (const p of [-0.18, 0.18]) T.disc(p * s, -s * 0.4, s * 0.07, '#3a2115'); T.disc(0, -s * 0.22, s * 0.07, '#3a2115'); },
  (T, s) => { T.shape(Array.from({ length: 10 }, (_, i) => { const a = i * 0.6283, r = i % 2 ? s * 0.42 : s * 0.92; return [Math.sin(a) * r, -Math.cos(a) * r]; }), '#ffd23a', '#e0922a', s * 0.09); },
];
const thing = (T, i, cx, cy, s) => { T.x.save(); T.x.translate(cx, cy); THINGS[((i % 8) + 8) % 8](T, s); T.x.restore(); };
const tag = (T, n, cx, cy, size = 78) => { const w = String(n).length * size * 0.56 + size * 0.9; T.shape([[cx - w / 2 - 34, cy], [cx - w / 2, cy - size * 0.66], [cx + w / 2, cy - size * 0.66], [cx + w / 2, cy + size * 0.66], [cx - w / 2, cy + size * 0.66]], '#ffe08a', INK, 6); T.disc(cx - w / 2 - 4, cy, 9, PAPER, INK, 4); T.text(n, cx + 10, cy + 3, size); };

/** A coin (1 and 2) or a note (5 and up). */
function piece(T, n, cx, cy, s) {
  const c = SPREAD[VALUES.indexOf(n)];
  if (n < 5) { const r = s * (n === 1 ? 0.42 : 0.48); T.disc(cx, cy, r, n === 1 ? '#f2c44a' : '#e6e9ee', n === 1 ? '#a86f14' : '#8b95a5', s * 0.06); T.disc(cx, cy, r * 0.7, n === 1 ? '#ffdf86' : '#f2c44a'); T.text(n, cx, cy + s * 0.03, s * 0.56); return; }
  const w = s * 1.62, h = s * 0.92; T.box(cx - w / 2, cy - h / 2, w, h, s * 0.1, c, INK, s * 0.045); T.box(cx - w / 2 + s * 0.09, cy - h / 2 + s * 0.09, w - s * 0.18, h - s * 0.18, s * 0.05, null, 'rgba(255,255,255,.65)', s * 0.035); T.disc(cx, cy, h * 0.37, 'rgba(255,250,240,.88)'); T.text(n, cx, cy + s * 0.03, n > 99 ? s * 0.38 : s * 0.5);
}
/** Lays money out in rows that fit a box, as large as it goes. `sums` writes how far the counting is. */
function spread(T, list, l, t, w, h, { sums = false, most = 190 } = {}) {
  if (!list.length) return; const size = (n) => (n < 5 ? 1.12 : 1.78), lay = (s) => { const rows = [[]]; let at = 0; for (const n of list) { const q = size(n) * s; if (at + q > w && rows.at(-1).length) { rows.push([]); at = 0; } rows.at(-1).push(n); at += q; } return rows; };
  const tall = sums ? 1.52 : 1.12; let s = most, rows = lay(s); while (rows.length * s * tall > h) rows = lay((s -= 4)); let sum = 0, y = t + (h - rows.length * s * tall) / 2 + s * 0.5;
  for (const r of rows) { let p = l + (w - r.reduce((a, n) => a + size(n) * s, 0)) / 2; for (const n of r) { const q = size(n) * s; piece(T, n, p + q / 2, y, s); sum += n; if (sums && !(r === rows.at(-1) && n === r.at(-1) && sum === list.reduce((a, b) => a + b, 0) && sums !== 'all')) T.text(sum, p + q / 2, y + s * 0.72, s * 0.36, BLUE); p += q; } y += s * tall; }
}

/** A ruler. `at(cm)` tells where a mark is. */
function ruler(T, at, y, top, { every = 1, h = 150 } = {}) {
  const cm = at(1) - at(0); T.box(at(0) - 26, y, at(top) - at(0) + 52, h, 14, '#ffd982', '#b87a20', 6);
  for (let i = 0; i <= top; i++) { const big = i % (every === 1 ? 5 : 10) === 0, half = every > 1 && i % 5 === 0; T.line([[at(i), y + 4], [at(i), y + (big ? 52 : half ? 38 : 28)]], INK, big ? 6 : every > 1 && cm < 18 ? 2.5 : 4); if (i % (every === 1 ? 1 : 10) === 0) T.text(i, at(i), y + h * 0.66, every === 1 ? Math.min(48, cm * 0.86) : 46); }
}
const PENCIL = (T, l, r, y, h = 74) => { const tip = Math.min(70, (r - l) * 0.45); T.box(l, y - h / 2, 26, h, 8, '#ff8fb8'); T.box(l + 20, y - h / 2, Math.max(4, r - l - tip - 20), h, 0, ORANGE); T.box(l + 20, y - h / 6, Math.max(4, r - l - tip - 20), h / 3, 0, '#ff8a55'); T.shape([[r - tip, y - h / 2], [r, y], [r - tip, y + h / 2]], '#f7d9a8'); T.shape([[r - tip * 0.36, y - h * 0.18], [r, y], [r - tip * 0.36, y + h * 0.18]], INK); };
const ribbon = (T, l, r, y, [c, low], h = 84) => { T.shape([[l, y - h / 2], [r, y - h / 2], [r, y + h / 2], [l, y + h / 2]], c); T.box(l, y - h * 0.09, r - l, h * 0.18, 0, low); };
const letter = (T, i, cx, cy, r = 44) => { T.disc(cx, cy, r, CHOICE[i][0], '#ffffff', 7); T.text('ABC'[i], cx, cy + 3, r * 1.15, '#ffffff'); };
function sunflower(T, i, cx, ground, h) { T.line([[cx, ground], [cx, ground - h]], '#63b52f', 26); for (const s of [-1, 1]) { T.x.beginPath(); T.x.ellipse(cx + s * 46, ground - h * 0.42 + s * 14, 48, 20, -s * 0.5, 0, 7); T.x.fillStyle = '#7dcf4a'; T.x.fill(); } for (let k = 0; k < 12; k++) { T.x.beginPath(); const a = k * 0.5236; T.x.ellipse(cx + Math.cos(a) * 62, ground - h + Math.sin(a) * 62, 36, 21, a, 0, 7); T.x.fillStyle = CHOICE[i][0]; T.x.fill(); } letter(T, i, cx, ground - h, 46); }
const parcel = (T, cx, base, s, [c, low], text) => { T.box(cx - s, base - s * 1.45, s * 2, s * 1.45, 12, c, low, 7); T.box(cx - s * 0.13, base - s * 1.45, s * 0.26, s * 1.45, 0, 'rgba(255,255,255,.45)'); T.box(cx - s * 0.82, base - s * 1.1, s * 1.64, s * 0.72, 12, PAPER, low, 5); T.text(text, cx, base - s * 0.73, s * 0.5); };
const weight = (T, n, cx, base, s) => { const w = s * (n > 9 ? 1.1 : n > 4 ? 0.95 : 0.8), h = w * 0.95; T.disc(cx, base - h - w * 0.12, w * 0.17, null, '#3f4a5a', w * 0.1); T.shape([[cx - w * 0.36, base - h], [cx + w * 0.36, base - h], [cx + w * 0.5, base], [cx - w * 0.5, base]], '#5b6f80', '#2f3b49', 5); T.text(n, cx, base - h * 0.42, w * 0.5, '#ffffff'); };
/** A balance. `tilt` is above 0 when the left side is heavier. Gives the middle and height of both pans. */
function balance(T, cx, foot, w, tilt, high = 380) {
  const top = foot - high, dy = tilt * high * 0.17, L = [cx - w, top + dy], R = [cx + w, top - dy], drop = high * 0.42; T.shape([[cx - 90, foot], [cx + 90, foot], [cx + 28, foot - 40], [cx - 28, foot - 40]], '#a87445', '#6d4426', 6); T.line([[cx, foot - 40], [cx, top]], '#a87445', 26); T.line([L, R], '#c98f52', 24); T.disc(cx, top, 26, '#ffd15a', '#a86a1c', 6);
  return [L, R].map(([px, py]) => { const s = w * 0.62; T.line([[px - s, py + drop], [px, py], [px + s, py + drop]], '#6d4426', 6); T.x.beginPath(); T.x.ellipse(px, py + drop, s * 1.12, 34, 0, 0, PI); T.x.fillStyle = '#ffd15a'; T.x.fill(); T.x.strokeStyle = '#a86a1c'; T.x.lineWidth = 6; T.x.stroke(); T.line([[px - s * 1.12, py + drop], [px + s * 1.12, py + drop]], '#a86a1c', 8); return [px, py + drop]; });
}

/** Dots in pairs, two by two. With `help` every pair gets a ring and a dot without a friend turns orange. */
function pairs(T, n, cx, cy, r, help) {
  const cols = Math.ceil(n / 2), gap = r * 2.7, l = cx - ((cols - 1) * gap) / 2;
  for (let c = 0; c < cols; c++) { const x = l + c * gap, full = c * 2 + 1 < n; if (help && full) T.box(x - r * 1.25, cy - r * 2.6, r * 2.5, r * 5.2, r * 1.25, '#fff0c0', '#e0b24a', 5); for (let k = 0; k < (full ? 2 : 1); k++) T.disc(x, cy - r * 1.3 + k * r * 2.6, r, help && !full ? ORANGE : BLUE); }
}
const FLOWER = [['#f2385a', '#a5173a'], ['#1f93b2', '#11607a'], ['#ffc93a', '#c98a1c']];
const bloom = (T, cx, cy, s, [c, low]) => { for (let k = 0; k < 5; k++) { const a = k * 1.2566; T.disc(cx + Math.sin(a) * s * 0.42, cy - Math.cos(a) * s * 0.42, s * 0.3, c, low, 3); } T.disc(cx, cy, s * 0.24, '#fff4c8', '#e0b24a', 3); };
/** A row of shells with numbers; null is the one to find. With `help` the jumps between them are shown. */
function shells(T, q, o) {
  const list = row(q.op, q.a, q.b), n = list.length, w = 960 / n, l = 32 + w / 2, y = 560, r = Math.min(125, w * 0.47), step = q.op === 'v' ? '−' : '+';
  if (o.help) for (let i = 0; i + 1 < n; i++) { const a = l + i * w, b = a + w, mid = (a + b) / 2; T.x.strokeStyle = i % 2 ? BLUE : ORANGE; T.x.lineWidth = 9; T.x.beginPath(); T.x.moveTo(a + r * 0.5, y - r * 1.5 - 6); T.x.quadraticCurveTo(mid, y - r * 1.5 - 150, b - r * 0.5, y - r * 1.5 - 6); T.x.stroke(); T.text(`${step}${q.b}`, mid, y - r * 1.5 - 110, 60, i % 2 ? BLUE : ORANGE); }
  list.forEach((v, i) => { const cx = l + i * w, open = v === null; T.x.beginPath(); T.x.moveTo(cx - r, y + r * 0.5); for (let k = 0; k <= 8; k++) { const a = PI + (k / 8) * PI; T.x.lineTo(cx + Math.cos(a) * r, y + r * 0.2 + Math.sin(a) * r * 1.5); } T.x.lineTo(cx + r, y + r * 0.5); T.x.closePath(); T.x.fillStyle = open ? '#fff0c0' : ['#ff9fbe', '#ffd59a', '#a8e0f0', '#c8b8f4', '#b8e8a8'][i % 5]; T.x.fill(); T.x.strokeStyle = open ? ORANGE : SOFT; T.x.lineWidth = 7; T.x.stroke(); T.text(open ? (o.solved ? q.answer : '?') : v, cx, y - r * 0.3, String(v ?? q.answer).length > 2 ? r * 0.8 : r * 1.05, open ? ORANGE : INK); });
  T.line([[40, y + r * 0.62], [984, y + r * 0.62]], '#e8c88a', 12);
}
/** A bar chart of flowers, 0 to 10, with three bars. */
function chart(T, q, o) {
  const c = bars(q.a), [x0, y0, cell] = [210, 800, 68], gap = 250, which = q.b < 3 ? [q.b] : GRAPH[q.b];
  for (let v = 0; v <= 10; v++) { const y = y0 - v * cell; T.line([[x0 - 20, y], [x0 + 3 * gap - 30, y]], v ? '#efe2c6' : INK, v ? 3 : 7); if (v) T.text(v, x0 - 60, y + cell / 2, 40, INK); }
  T.line([[x0 - 20, y0], [x0 - 20, y0 - 10 * cell - 20]], INK, 7);
  c.forEach((n, b) => { const cx = x0 + 90 + b * gap, on = which.includes(b);
    for (let k = 0; k < n; k++) { const cy = y0 - (k + 0.5) * cell, extra = o.help && q.b >= 10 && q.b < 20 && b === which[0] && k >= c[which[1]]; T.box(cx - 70, cy - cell / 2 + 3, 140, cell - 6, 12, extra ? '#ffe08a' : o.help && on ? '#fff4dc' : null, extra ? ORANGE : null, 5); bloom(T, cx, cy, cell * 0.85, FLOWER[b]); if (o.help && on && q.b >= 20) T.text(b === which[1] ? c[which[0]] + k + 1 : k + 1, cx + 95, cy, 34, BLUE); }
    bloom(T, cx, y0 + 55, 60, FLOWER[b]); if (o.help && q.b < 10 && on) T.line([[cx - 80, y0 - (n - 0.5) * cell], [x0 - 20, y0 - (n - 0.5) * cell]], ORANGE, 6, [14, 12]); });
}
const DRAW = {
  i: (T, q, o) => { if (q.a <= 20) { T.text(q.a, 512, 170, 200); pairs(T, q.a, 512, 600, Math.min(48, 330 / Math.ceil(q.a / 2)), o.help || o.solved); return; }
    const s = String(q.a); T.text(s[0], 420, 360, 330); T.disc(620, 360, 150, o.help || o.solved ? '#fff0c0' : null, o.help || o.solved ? ORANGE : null, 10); T.text(s[1], 620, 365, 330, o.help || o.solved ? ORANGE : INK);
    if (o.help || o.solved) [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].forEach((d) => T.text(d, 102 + d * 91, 720, 70, d % 2 ? RED : BLUE)); },
  a: (T, q, o) => { quad(q.a, q.b).forEach((n, i) => { const cx = 134 + i * 252, top = 230; T.shape([[cx - 105, 800], [cx - 105, top + 90], [cx, top], [cx + 105, top + 90], [cx + 105, 800]], '#8a7ab0', '#4f3f7a', 7); T.box(cx - 80, top + 110, 160, 560, 70, '#2f2650'); T.text(n, cx, top + 260, n > 9 ? 100 : 130, '#fff4c8');
    if (o.help && n <= 20) pairs(T, n, cx, top + 470, Math.min(15, 70 / Math.ceil(n / 2)), true); else if (o.help) T.disc(cx + 32, top + 262, 46, null, ORANGE, 7); }); },
  f: shells, v: shells, q: shells,
  m: chart,
  c: (T, q, o) => spread(T, money(q.a, q.b), 50, 50, 924, 800, { sums: o.help }),
  p: (T, q, o) => { thing(T, q.a * 7 + 3, 330, 175, 130); tag(T, q.a, 660, 175, 110); T.box(46, 340, 932, 516, 30, '#f7e3b4', SOFT, 7); spread(T, o.built ?? [], 76, 365, 872, 466, { most: 170, sums: o.help && 'all' }); if (!o.built?.length) T.text('?', 512, 600, 190, SOFT); },
  g: (T, q, o) => { thing(T, q.b * 3 + q.a, 200, 180, 118); tag(T, q.b, 230, 390, 92); piece(T, q.a, 700, 235, 280); if (o.solved) spread(T, money(q.answer), 80, 500, 864, 330, { most: 150 }); else if (o.help) T.hops(730, q.b, up(q.b, q.a))(); else { T.line([[330, 640], [690, 640]], SOFT, 14); T.shape([[330, 595], [250, 640], [330, 685]], SOFT); T.text('?', 780, 645, 190, ORANGE); } },
  u: (T, q, o) => { const y = o.help ? 170 : 290; [[q.a, 250, 0], [q.b, 774, 5]].forEach(([n, cx, i]) => { thing(T, n * 3 + i, cx, y, o.help ? 118 : 165); tag(T, n, cx, y + (o.help ? 200 : 290), 96); if (o.help) spread(T, money(n), cx - 220, 500, 440, 350, { most: 120 }); }); T.text('+', 512, y + 40, 150, ORANGE); },
  w: (T, q, o) => {
    const s = sizes(q.a), tall = q.b > 1, shift = [[0.9, 0, 1.8], [1.6, 0.8, 0], [0, 1.7, 0.8]][q.a % 3];
    if (!tall) { const u = 74, l = (i) => 110 + (o.help ? 0 : shift[i] * u * (q.a > 5 ? 1 : 0.7)); s.forEach((n, i) => { const y = 170 + i * 280; ribbon(T, l(i), l(i) + n * u, y, CHOICE[i], 130); letter(T, i, l(i) + 70, y, 50); }); if (o.help) { T.line([[110, 50], [110, 850]], INK, 8, [20, 18]); s.forEach((n, i) => T.line([[110 + n * u, 80 + i * 280], [110 + n * u, 850]], CHOICE[i][1], 7, [14, 16])); } return; }
    const u = 58, g = (i) => 850 - (o.help ? 0 : shift[i] * 62); s.forEach((n, i) => { const cx = 190 + i * 322; if (!o.help) T.box(cx - 120, g(i), 240, 880 - g(i), 12, '#c98f52', '#8a5a33', 6); else T.line([[cx - 130, 850], [cx + 130, 850]], '#8a5a33', 12); T.box(cx - 62, g(i) - 66, 124, 70, 10, '#d9805a', '#8a4632', 5); sunflower(T, i, cx, g(i) - 60, n * u); if (o.help) T.line([[60, 790 - n * u], [964, 790 - n * u]], CHOICE[i][1], 5, [12, 16]); });
  },
  r: (T, q, o) => { const u = 56, l = 70 + q.b * u, at = (cm) => 70 + (o.slide ?? 0) * u + cm * u; PENCIL(T, l, l + q.a * u, 330, 120); ruler(T, at, 440, 15, { h: 190 }); if (o.help) for (const p of [l, l + q.a * u]) T.line([[p, 220], [p, 560]], BLUE, 7, [16, 16]); if (q.b) { T.line([[380, 760], [640, 760]], SOFT, 16); T.shape([[380, 715], [300, 760], [380, 805]], SOFT); T.shape([[640, 715], [720, 760], [640, 805]], SOFT); } },
  l: (T, q, o) => { const top = q.a > 20 ? 60 : 20, u = 900 / top, at = (cm) => 62 + cm * u; T.text(`${q.a} cm`, 512, 130, 130, ORANGE); let x = 0; ruler(T, at, 520, top, { every: top > 20 ? 5 : 1, h: 170 }); for (const [i, n] of (o.built ?? []).entries()) { if (x + n > top + 0.5) break; T.box(at(x), 340, n * u, 170, 8, ['#d9a05a', '#c98a45'][i % 2], '#7d5230', 6); T.text(n, at(x + n / 2), 428, Math.min(74, n * u * 0.9), '#fffaf0'); x += n; } if (o.help) { T.line([[at(q.a), 290], [at(q.a), 720]], ORANGE, 9, [18, 16]); } },
  d: (T, q, o) => { const u = 58, at = (cm) => 78 + cm * u; ribbon(T, at(0), at(q.a), 190, CHOICE[0], 120); ribbon(T, at(0), at(q.b), 350, CHOICE[1], 120); ruler(T, at, 440, 15, { h: 170 }); if (o.help) { T.line([[at(q.b), 110], [at(q.b), 520]], INK, 7, [16, 14]); T.line([[at(q.a), 110], [at(q.a), 520]], INK, 7, [16, 14]); for (let i = q.b; i < q.a; i++) T.box(at(i) + 5, 300, u - 10, 100, 12, '#ffd54a', '#b87a20', 5); T.hops(780, q.b, up(q.b, q.a), 200, 824)(); } },
  j: (T, q, o) => { const w = 880, m = 72 + (w * q.a) / (q.a + q.b); ribbon(T, 72, m, 260, CHOICE[0], 190); ribbon(T, m, 72 + w, 260, CHOICE[1], 190); const say = (n, l, r) => { const cx = (l + r) / 2; T.line([[l + 8, 420], [r - 8, 420]], INK, 7); for (const p of [l + 8, r - 8]) T.line([[p, 395], [p, 445]], INK, 7); T.text(`${n} cm`, Math.min(850, Math.max(170, cx)), 500, 84); }; say(q.a, 72, m); say(q.b, m, 72 + w); if (o.help) T.hops(780, q.a, [q.b - (q.b % 10), q.b % 10].filter(Boolean))(o.solved ? undefined : '?'); },
  h: (T, q, o) => { const u = 9, at = (cm) => 62 + cm * u; ribbon(T, at(0), at(q.a), 230, CHOICE[0], 170); T.box(at(q.a), 145, (100 - q.a) * u, 170, 0, null, SOFT, 7); T.text('?', at(q.a + (100 - q.a) / 2), 235, Math.min(130, (100 - q.a) * u + 30), ORANGE); ruler(T, at, 340, 100, { every: 5, h: 170 }); T.text('1 m', 512, 590, 100); if (o.help) T.hops(790, q.a, up(q.a, 100))(); },
  o: (T, q) => { const w = weighings(q.a), flip = (q.a * 5 + q.b * 3) % 2, two = w.length > 1; w.forEach(([heavy, light], i) => { const side = (flip + i) % 2, pair = side ? [heavy, light] : [light, heavy], foot = two ? 425 + i * 440 : 800, high = two ? 330 : 600, pans = balance(T, 512, foot, two ? 280 : 290, side ? 1 : -1, high); pans.forEach(([px, py], n) => { const s = two ? 76 : 120; thing(T, q.a * 2 + pair[n] * 3, px, py - s * 0.92, s); letter(T, pair[n], px + (two ? 118 : 0), two ? py - 46 : py + 110, 44); }); }); },
  k: (T, q, o) => { // A scale with a round face. The hand goes around once from 0 to the top number.
    const cx = 512, cy = 505, R = 350, top = q.b, step = top > 20 ? 5 : 1, big = top > 20 ? 10 : o.help ? 1 : 5, ang = (v) => (-0.75 + (1.5 * v) / top) * PI - PI / 2, P = (v, r) => [cx + Math.cos(ang(v)) * r, cy + Math.sin(ang(v)) * r];
    thing(T, q.a, cx, 78, 78); T.box(cx - 220, 146, 440, 26, 12, '#c98f52', '#7d5230', 5); T.disc(cx, cy, R, PAPER, '#e2a83a', 26); for (let v = 0; v <= top; v += step) { const b = v % (top > 20 ? 10 : 5) === 0; T.line([P(v, R - 22), P(v, R - (b ? 66 : 46))], INK, b ? 9 : 5); if (v % big === 0) T.text(v, ...P(v, R - 108), big === 1 ? 40 : 62); }
    T.line([[cx, cy], P(q.a, R - 58)], RED, 16); if (o.help) T.disc(...P(q.a, R - 44), 24, null, BLUE, 8); T.disc(cx, cy, 30, INK); T.text('kg', cx, cy + 210, 80, '#7a4d26');
  },
  b: (T, q, o) => { const built = o.built ?? [], sum = built.reduce((a, b) => a + b, 0), [l, r] = balance(T, 512, 860, 280, Math.sign(q.a - sum), 640); parcel(T, l[0], l[1], 128, CHOICE[0], `${q.a} kg`); const rows = [built.slice(0, 4), built.slice(4, 8), built.slice(8)], s = built.length > 4 ? 88 : 104; rows.forEach((row, n) => row.forEach((v, i) => weight(T, v, r[0] + (i - (row.length - 1) / 2) * s * 0.96, r[1] - n * s * 1.12, s))); if (o.help && built.length) T.text(`${sum} kg`, r[0], r[1] + 95, 76, BLUE); if (!built.length) T.text('?', r[0], r[1] - 90, 150, ORANGE); },
  e: (T, q, o) => { const y = o.help ? 470 : 640; parcel(T, 270, y, 190, CHOICE[0], `${q.a} kg`); parcel(T, 754, y, 190, CHOICE[1], `${q.b} kg`); T.line([[50, y + 6], [974, y + 6]], '#8a5a33', 14); if (o.help) T.hops(770, q.b, up(q.b, q.a))(); },
  z: (T, q, o) => { const y = o.help ? 470 : 640; parcel(T, 270, y, 190, CHOICE[0], `${q.a} kg`); parcel(T, 754, y, 190, CHOICE[1], `${q.b} kg`); T.text('+', 512, y - 120, 130, ORANGE); T.line([[50, y + 6], [974, y + 6]], '#8a5a33', 14); if (o.help) T.hops(770, q.a, [q.b - (q.b % 10), q.b % 10].filter(Boolean))(o.solved ? undefined : '?'); },
};
/** Draws a question. `help` shows how to work it out, `built` is what the child put down, `slide` how far the ruler was moved. */
export function draw(canvas, q, o = {}) {
  const x = canvas.getContext('2d'); x.setTransform(canvas.width / WIDE, 0, 0, canvas.height / HIGH, 0, 0); x.fillStyle = PAPER; x.fillRect(0, 0, WIDE, HIGH); if (ASKS[q.op]) DRAW[q.op](tools(x), q, o);
}
/** A piece to tap: a coin, a note, a plank or a weight. */
export function button(op, n) {
  const c = document.createElement('canvas'), wide = op === 'p' ? n > 4 : op === 'l', T = (c.width = wide ? 210 : 132, c.height = 132, tools(c.getContext('2d'))); if (op === 'p') piece(T, n, c.width / 2, 66, wide ? 118 : 124); else if (op === 'b') weight(T, n, 66, 122, n > 9 ? 92 : 100); else { const w = 60 + n * 14; T.box((210 - w) / 2, 26, w, 80, 8, '#d9a05a', '#7d5230', 7); T.text(n, 105, 68, 62, PAPER); } return c.toDataURL();
}

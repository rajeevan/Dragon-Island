// The moving picture of a sum in small steps (src/split.js). Plus and minus: the number breaks into two coloured parts, and each
// part moves into the next small sum. Tables: the dragon jumps to 5 or 10 times first, and then the last bit forward or back.
import { sign } from './lang.js';

const NS = 'http://www.w3.org/2000/svg', INK = '#5a3418', PART = ['#e2521f', '#1b83a0'], RIGHT = '#4c9a24', WHOLE = '#7a55b8', LINE = '#cda766', WHITE = '#fff';
// ---- Small drawings, each around its own middle
const text = (s, size = 34, color = INK) => `<text y="${size * 0.36}" font-size="${size}" fill="${color}">${s}</text>`;
const tile = (s, color, w = String(s).length > 2 ? 68 : 56, h = 46, size = 30) => `<rect x="${-w / 2}" y="${-h / 2 + 4}" width="${w}" height="${h}" rx="13" fill="${INK}" opacity=".25"/><rect x="${-w / 2}" y="${-h / 2}" width="${w}" height="${h}" rx="13" fill="${color}"/>${text(s, size, color === WHITE ? INK : WHITE)}`;
/** The open place, or the number that belongs in it. What the child types shows up in its text. */
const slot = (n, w = 62, h = 48, size = 32) => (n === null ? `<g class="slot"><rect x="${-w / 2}" y="${-h / 2}" width="${w}" height="${h}" rx="13" fill="${WHITE}" stroke="${PART[0]}" stroke-width="3.5" stroke-dasharray="7 5"/>${text('?', size, PART[0])}</g>` : tile(n, RIGHT, Math.max(w, String(n).length > 2 ? 72 : 0), h, size));
const both = (n) => `${tile(n, PART[0])}<path d="M8-23H15Q28-23 28-10V10Q28 23 15 23H-8Z" fill="${PART[1]}"/>${text(n, 30, WHITE)}`;
const leg = (x1, y1, x2, y2) => `<path d="M${x1} ${y1}L${x2} ${y2}" stroke="${LINE}" stroke-width="5" stroke-linecap="round"/>`;
const head = (color) => `<path d="M-11-17l-6-12 12 6zM11-17l6-12-12 6z" fill="#ffc53a"/><circle r="20" fill="${color}" stroke="#fff" stroke-width="3"/><ellipse cy="8" rx="12" ry="7.500" fill="#fff" opacity=".3"/><path d="M-6 9q6 5 12 0" fill="none" stroke="#3a2115" stroke-width="2.4" stroke-linecap="round"/><circle cx="-7" cy="-5" r="5.400" fill="#fff"/><circle cx="7" cy="-5" r="5.400" fill="#fff"/><circle cx="-6" cy="-5" r="2.800" fill="#3a2115"/><circle cx="8" cy="-5" r="2.800" fill="#3a2115"/>`;

/** Everything in the picture at step `at` (-1: before the first), by name: [x, y, size, how clear, drawing, where it comes from]. `got`: the step was just answered. */
export function scene(q, at, got, { color = PART[0], words = {} } = {}) { return (q.op === 'x' ? jumps : breaks)(q, at, got, color, words); }

function breaks({ op, a, b, split: { parts: [p, r], steps } }, at, got, _, words) {
  const o = {}, sg = sign(op), byTen = steps[0].ask === 'b' && steps[1].ask === 'b', mid = steps[2].a, num = (i) => (at > i || (at === i && got) ? steps[i].want : null), row = 92, white = (n) => tile(n, WHITE), eq = text('=', 34), last = () => {
    Object.assign(o, { mid: [58, row, 1.1, 1, white(mid)], op: [107, row, 1, 1, text(sg, 36)], r: [156, row, 1.1, 1, tile(r, PART[1])], eq: [205, row, 1, 1, eq], end: [264, row, 1.1, 1, slot(num(2))] });
  };
  if (at < 0) return { a: [66, row, 1.1, 1, white(a)], op: [118, row, 1, 1, text(sg, 36)], b: [170, row, 1.1, 1, both(b)], eq: [220, row, 1, 1, eq], end: [266, row, 1, 1, text('?', 42, PART[0])] };
  if (at === 2) { last(); return o; }
  // The number on top, with its two parts hanging below it.
  const tree = (left, right) => Object.assign(o, { a: [50, 32, 0.85, 0.35, white(a)], op: [98, 32, 0.85, 0.35, text(sg, 36)], legs: [0, 0, 1, 1, leg(152, 62, 124, 88) + leg(188, 62, 216, 88)], b: [170, 32, 1.1, 1, `<g class="${at ? '' : 'crack'}">${both(b)}</g>`], p: [112, 112, 1.1, 1, left, 170, 32], r: [228, 112, 1.1, 1, right, 170, 32] });
  if (byTen) { // 8 + 5: the first part drops into 8 + ? = 10, and then the child finds what is left of the 5.
    if (at === 1) return tree(tile(p, PART[0]), num(1) === null ? slot(null) : tile(r, PART[1]));
    return Object.assign(o, { b: [156, 30, 1, 1, `<g class="crack">${both(b)}</g>`], legs: [0, 0, 1, 1, leg(156, 58, 156, 78) + leg(190, 30, 222, 30)], r: [250, 30, 0.8, 0.5, tile('?', PART[1]), 156, 30], a: [58, 108, 1.1, 1, white(a)], op: [107, 108, 1, 1, text(sg, 36)], p: [156, 108, 1.1, 1, num(0) === null ? slot(null) : tile(p, PART[0]), 156, 30], eq: [205, 108, 1, 1, eq], mid: [262, 108, 1.1, 1, white(mid)] });
  }
  if (at === 0) return Object.assign(tree(tile(p, PART[0]), num(0) === null ? slot(null) : tile(r, PART[1])), { p2: [112, 152, 1, 1, text(words.tens ?? '', 16, PART[0])], r2: [228, 152, 1, 1, text(words.ones ?? '', 16, PART[1])] });
  return Object.assign(o, { a: [58, row, 1.1, 1, white(a)], op: [107, row, 1, 1, text(sg, 36)], p: [156, row, 1.1, 1, tile(p, PART[0])], eq: [205, row, 1, 1, eq], mid: [264, row, 1.1, 1, slot(num(1))], r: [300, 28, 0.75, 0.6, tile(r, PART[1])], r2: [246, 28, 1, 1, text(words.later ?? '', 16, PART[1])] });
}

function jumps({ a, b, split: { near, rest, left, steps } }, at, got, color) {
  const o = {}, up = near < a, unit = 268 / Math.max(a, near), S = 34, X = (n) => S + n * unit, M = X(near), E = X(a), base = 92, num = (i) => (at > i || (at === i && got) ? steps[i].want : null), x = sign('x'), s = up ? '+' : sign('-'), back = !up;
  const arc = (from, to, h, c, w, more = '') => `<path d="M${from} ${base - 7}Q${(from + to) / 2} ${base - 7 - h * 2} ${to} ${base - 7}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" ${more}/>`, hops = (from, n, step, h, c, w) => Array.from({ length: n }, (_, i) => arc(from + i * step, from + (i + 1) * step, h, c, w)).join('');
  const stone = (id, px, on) => { o[`s${id}`] = [px, base, 1, on ? 1 : 0.4, `<ellipse rx="16" ry="6.500" fill="#fff" stroke="${INK}" stroke-width="3.500"/>`]; }, number = (id, px, n, c) => { o[`n${id}`] = [px, base + 26, 1, 1, n === null ? `<g class="slot">${text('?', 28, PART[0])}</g>` : text(n, 23, c)]; };
  o.line = [0, 0, 1, 1, `<path d="M14 ${base}H328" stroke="${LINE}" stroke-width="7" stroke-linecap="round"/>`]; stone('S', S, true); number('S', S, 0, INK);
  if (at < 0) { stone('E', E, false); o.big = [170, 34, 1.1, 1, tile(`${a} ${x} ${b}`, WHOLE, 104)]; }
  else {
    // Both stops are close together when the last jump goes back, so their numbers move apart a little.
    const apart = back && at > 0 ? Math.max(0, 40 - rest * unit) / 2 + 2 : 0; stone('M', M, true); number('M', Math.min(322, M + apart), num(0), PART[0]);
    o.first = [0, 0, 1, 1, hops(S, near, unit, near > 5 ? 13 : 17, PART[0], 4) + arc(S, M, 38, PART[0], 3, 'stroke-dasharray="1 8"')]; o.t1 = [(S + M) / 2 - (back ? 14 : 0), 22, 1, 1, tile(`${near} ${x} ${b}`, PART[0], 82, 30, 20), 170, 34];
    if (at > 0) { stone('E', E, true); number('E', E - apart, num(1), RIGHT); }
    // Going back, the jump runs below the line, so it is not lost behind the first ones.
    o.second = [0, 0, 1, at ? 1 : 0.35, back ? `<path d="M${M} ${base + 8}Q${(M + E) / 2} ${base + 30} ${E} ${base + 8}" fill="none" stroke="${PART[1]}" stroke-width="6" stroke-linecap="round"/>` : hops(M, rest, unit, 17, PART[1], 6)];
    o.t2 = [back ? 302 : Math.min(302, (M + E) / 2 + 8), back ? 22 : 34, 1, at ? 1 : 0.5, tile(`${s}${left}`, PART[1], 56, 30, 20), 170, 34];
  }
  if (at >= 0) { const { a: f, op, b: g } = steps[at], n = num(at); o[`eq${at}`] = [170, 160, 1, 1, `<g transform="translate(-84 0)">${text(f, 36, PART[0])}</g><g transform="translate(-44 0)">${text(sign(op), 32)}</g><g transform="translate(-4 0)">${text(g, 36, at ? PART[1] : INK)}</g><g transform="translate(36 0)">${text('=', 32)}</g><g transform="translate(88 0)">${slot(n, 58, 42, 29)}</g>`]; }
  const from = at === 1 ? M : S, to = at === 1 ? E : at === 0 ? M : S, there = got || (at < 0); o.dragon = [there ? to : from, base - 24, 1, 1, `<g class="${got ? 'hop' : ''}">${head(color)}</g>`];
  return o;
}

/** Draws the steps into an SVG. Things that stay move to their new place, the rest fades in and out. */
export class Steps {
  constructor(svg, q, look = {}) { Object.assign(this, { svg, q, look, parts: new Map() }); svg.textContent = ''; svg.setAttribute('viewBox', `0 0 340 ${q.op === 'x' ? 186 : 164}`); }
  show(at, got = false) {
    const all = scene(this.q, at, got, this.look), { parts } = this;
    for (const [id, g] of parts) if (!all[id]) { parts.delete(id); g.style.opacity = 0; g.querySelector('.slot')?.classList.remove('slot'); setTimeout(() => g.remove(), 450); }
    for (const [id, [x, y, size, clear, html, fx = x, fy = y]] of Object.entries(all)) {
      let g = parts.get(id); const place = (px, py, s, c) => { g.style.transform = `translate(${px}px, ${py}px) scale(${s})`; g.style.opacity = c; };
      if (!g) { g = document.createElementNS(NS, 'g'); g.setAttribute('class', 'el'); parts.set(id, g); this.svg.append(g); place(fx, fy, size, 0); g.getBoundingClientRect(); }
      if (g.html !== html) { g.innerHTML = html; g.html = html; } place(x, y, size, clear);
    }
    for (const id of Object.keys(all)) this.svg.append(parts.get(id)); // the dragon stays on top of the line
  }
}

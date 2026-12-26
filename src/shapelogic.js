// The puzzles of Shape Island, without any drawing: shapes made of squares, and what makes each puzzle right.
// A square is [x, y], with y going towards the player. Every puzzle takes `random`, so tests can repeat it.

export const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
export const K = (c) => c[0] + ',' + c[1];
const pick = (a, random) => a[Math.floor(random() * a.length)];
const between = (a, b, random) => a + Math.floor(random() * (b - a + 1));
export const shuffle = (list, random = Math.random) => { const a = [...list]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

/** Moved so the shape starts at 0, 0, in a fixed order. */
export const norm = (cs) => { const mx = Math.min(...cs.map((c) => c[0])), my = Math.min(...cs.map((c) => c[1])); return cs.map(([x, y]) => [x - mx, y - my]).sort((a, b) => a[1] - b[1] || a[0] - b[0]); };
/** A quarter turn, clockwise as seen from above. */
export const rot = (cs) => norm(cs.map(([x, y]) => [-y, x]));
export const flip = (cs) => norm(cs.map(([x, y]) => [-x, y]));
export const turnN = (cs, k) => { let r = norm(cs); for (let i = 0; i < k; i++) r = rot(r); return r; };
export const key = (cs) => norm(cs).map(K).join(' ');
/** The same for a shape in every turn. */
export const canon = (cs) => [0, 1, 2, 3].map((k) => key(turnN(cs, k))).sort()[0];
/** The same for a shape in every turn, and for its mirror image. */
export const canonM = (cs) => [canon(cs), canon(flip(cs))].sort()[0];
export const ext = (cs) => [Math.max(...cs.map((c) => c[0])) + 1, Math.max(...cs.map((c) => c[1])) + 1];

/** A random shape of `n` squares that fits in `w` by `h`. */
export function grow(n, w, h, random = Math.random) {
  let cs = [[0, 0]];
  for (let g = 0; cs.length < n && g < 999; g++) {
    const [x, y] = pick(cs, random), [dx, dy] = pick(DIRS, random), c = [x + dx, y + dy];
    if (cs.some((d) => d[0] === c[0] && d[1] === c[1])) continue;
    const t = norm([...cs, c]), [a, b] = ext(t); if (a <= w && b <= h) cs = t;
  }
  return cs;
}
/** Cuts a shape into `k` pieces that hang together, of about the same size. */
export function split(region, k, random = Math.random) {
  const own = new Map(), cells = new Set(region.map(K)), seeds = shuffle(region, random).slice(0, k), parts = seeds.map((s) => [s]);
  seeds.forEach((s, i) => own.set(K(s), i));
  while (own.size < region.length) {
    const opts = []; parts.forEach((p, i) => p.forEach(([x, y]) => DIRS.forEach(([dx, dy]) => { const c = [x + dx, y + dy]; if (cells.has(K(c)) && !own.has(K(c))) opts.push([i, c]); })));
    const min = Math.min(...opts.map((o) => parts[o[0]].length)), o = pick(opts.filter((q) => parts[q[0]].length <= min + 1), random);
    own.set(K(o[1]), o[0]); parts[o[0]].push(o[1]);
  }
  return parts;
}

/** Fill the hole: a hole in the path, and the stones that fill it. Higher levels have more stones, turned the wrong way. */
export function fillPuzzle(level, random = Math.random) {
  const cfg = [{ n: [6, 6], k: 2, w: 3, h: 3, turn: false }, { n: [9, 10], k: 3, w: 4, h: 4, turn: true }, { n: [11, 13], k: 4, w: 5, h: 4, turn: true }][level];
  let hole, parts;
  for (let t = 0; t < 800; t++) { hole = grow(between(...cfg.n, random), cfg.w, cfg.h, random); parts = split(hole, cfg.k, random); if (parts.every((p) => p.length >= 2 && p.length <= 4 && Math.max(...ext(norm(p))) <= 4)) break; }
  const pieces = parts.map((p) => ({ sol: norm(p), home: [Math.min(...p.map((c) => c[0])), Math.min(...p.map((c) => c[1]))], turns: cfg.turn ? between(0, 3, random) : 0 }));
  if (cfg.turn && pieces.every((p) => key(turnN(p.sol, p.turns)) === key(p.sol))) { const p = pieces.find((q) => key(rot(q.sol)) !== key(q.sol)); if (p) p.turns = 1; }
  return { hole, pieces };
}
/**
 * Where a stone dropped near the hole goes: the free place closest to `x`, `y` (its top-left corner, in squares).
 * Being up to `reach` squares off is fine, so a child's finger need not be exact. Null when nothing fits near.
 */
export function snap(hole, taken, shape, x, y, reach = 1.4) {
  const inside = new Set(hole.map(K)), busy = new Set(taken.map(K)); let best = null, dist = reach;
  for (let cx = Math.round(x) - 2; cx <= Math.round(x) + 2; cx++) for (let cy = Math.round(y) - 2; cy <= Math.round(y) + 2; cy++) {
    if (!shape.every(([a, b]) => inside.has(K([cx + a, cy + b])) && !busy.has(K([cx + a, cy + b])))) continue;
    const d = Math.hypot(cx - x, cy - y); if (d <= dist) { dist = d; best = [cx, cy]; }
  }
  return best;
}

/** Which key opens the door: a shape cut out of a door, and four stones. One is the same shape turned; the others are its mirror image or other shapes. */
export function keyPuzzle(level, random = Math.random) {
  const n = [4, 5, 6][level];
  let hole; do hole = grow(n, 4, 4, random); while (canon(hole) === canon(flip(hole)));
  const turns = between(1, 3, random), keys = [{ shape: turnN(hole, turns), right: true, turns }], used = new Set([key(keys[0].shape)]);
  const add = (cs) => { if (!used.has(key(cs))) { used.add(key(cs)); keys.push({ shape: cs, right: false }); } };
  for (let t = 0; keys.length < 1 + level && t < 60; t++) add(turnN(flip(hole), between(0, 3, random))); // mirror images are the hard ones
  for (let t = 0; keys.length < 4 && t < 999; t++) { const o = grow(n, 4, 4, random); if (canonM(o) !== canonM(hole)) add(turnN(o, between(0, 3, random))); }
  return { hole, keys: shuffle(keys, random) };
}

/**
 * Mirror stones: a floor of `cols` by `rows` tiles with a mirror across the middle. `given` stones stand on one side;
 * `want` is where the stones from the pile must go on the other side. `across` puts the mirror from left to right.
 */
export function mirrorPuzzle(level, random = Math.random) {
  const cfg = [{ a: 2, b: 3, n: 3 }, { a: 3, b: 4, n: 4 }, { a: 3, b: 4, n: 6 }][level], across = level === 2 && random() < 0.5;
  const all = []; for (let i = 0; i < cfg.a; i++) for (let j = 0; j < cfg.b; j++) all.push([i, j]);
  let near; do near = shuffle(all, random).slice(0, cfg.n); while (!near.some(([i]) => i === 0) || !near.some(([i]) => i > 0)); // i counts away from the mirror
  const at = (i, j, mine) => (across ? [j, mine ? cfg.a + i : cfg.a - 1 - i] : [mine ? cfg.a + i : cfg.a - 1 - i, j]);
  return { cols: across ? cfg.b : 2 * cfg.a, rows: across ? 2 * cfg.a : cfg.b, line: cfg.a, across, given: near.map(([i, j]) => at(i, j, false)), want: near.map(([i, j]) => at(i, j, true)) };
}
/** Whether a tile is on the side where the child puts stones. */
export const mine = (m, [x, y]) => (m.across ? y >= m.line : x >= m.line);
export const mirrored = (m, placed) => placed.length === m.want.length && m.want.every((w) => placed.some((p) => K(p) === K(w)));

/** The floor picture: nine tiles, one missing, slid out of order by a few random moves. Tile 8 is the gap. */
export const SLIDE_NEXT = [[1, 3], [0, 2, 4], [1, 5], [0, 4, 6], [1, 3, 5, 7], [2, 4, 8], [3, 7], [4, 6, 8], [5, 7]];
export const SOLVED = '012345678';
export function slidePuzzle(level, random = Math.random) {
  const a = [0, 1, 2, 3, 4, 5, 6, 7, 8]; let last = -1;
  for (let i = 0; i < [5, 11, 20][level] || a.join('') === SOLVED; i++) { const e = a.indexOf(8), n = pick(SLIDE_NEXT[e].filter((q) => q !== last), random); [a[e], a[n]] = [a[n], a[e]]; last = e; }
  return a;
}
/** The tile to move first on the shortest way back to the picture, or -1 when it is whole. */
export function slideHint(a) {
  const s0 = a.join(''), e0 = s0.indexOf('8'), prev = new Map([[s0, null]]); let q = [s0];
  if (s0 === SOLVED) return -1;
  while (q.length) {
    const nq = [];
    for (const s of q) { const e = s.indexOf('8'); for (const n of SLIDE_NEXT[e]) { const c = s.split(''); [c[e], c[n]] = [c[n], c[e]]; const t = c.join(''); if (prev.has(t)) continue; prev.set(t, s); if (t === SOLVED) { let x = t; while (prev.get(x) !== s0) x = prev.get(x); return +x[e0]; } nq.push(t); } }
    q = nq;
  }
  return -1;
}

/** Count the crates: a tower that is never higher at the front, so every top can be seen. h[y][x], with y towards the player. */
export function cratePuzzle(level, random = Math.random) {
  const cfg = [{ w: 2, d: 2, m: 2, lo: 3, hi: 6 }, { w: 3, d: 2, m: 3, lo: 5, hi: 10 }, { w: 3, d: 3, m: 3, lo: 8, hi: 16 }][level];
  if (level === 1 && random() < 0.5) [cfg.w, cfg.d] = [cfg.d, cfg.w];
  let h = [[2, 1], [1, 0]];
  for (let t = 0; t < 400; t++) {
    const g = []; for (let y = 0; y < cfg.d; y++) { g[y] = []; for (let x = 0; x < cfg.w; x++) { const cap = Math.min(y ? g[y - 1][x] : cfg.m, x ? g[y][x - 1] : cfg.m); g[y][x] = x || y ? between(random() < 0.25 ? 0 : Math.max(0, cap - 2), cap, random) : between(Math.max(1, cfg.m - 1), cfg.m, random); } }
    const n = g.flat().reduce((a, b) => a + b, 0); if (n >= cfg.lo && n <= cfg.hi) { h = g; break; }
  }
  const n = h.flat().reduce((a, b) => a + b, 0), near = shuffle([n - 2, n - 1, n + 1, n + 2].filter((x) => x > 0), random).slice(0, 3);
  return { h, n, choices: shuffle([n, ...near], random), max: cfg.m };
}

/** The kinds of puzzle, in the order they are drawn from. */
export const KINDS = ['fill', 'key', 'mirror', 'slide', 'crates'];
/** How hard the puzzles are: they grow with every time the island was finished. */
export const levelFor = (runs) => Math.min(2, runs);

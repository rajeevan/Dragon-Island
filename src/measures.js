// Questions about money, length, weight and little stories: which ones there are, and what is right. No pictures here: src/pictures.js draws them.
// Each kind of question has a letter of its own, that stands where a plus or minus does in the name of a sum. All amounts are whole numbers.
import { addMinutes } from './clock.js';

/** The letters. `base`: it is really a plus, a minus or a times. `build`: the child puts the answer together. `which`: one of a few things is the answer. */
export const ASKS = {
  c: { kind: 'money' }, p: { kind: 'money', build: [1, 2, 5, 10, 20, 50] }, g: { kind: 'money', base: '-' }, u: { kind: 'money', base: '+' },
  w: { kind: 'length', which: true }, r: { kind: 'length' }, l: { kind: 'length', build: [1, 2, 5, 10] }, d: { kind: 'length', base: '-' }, j: { kind: 'length', base: '+' }, h: { kind: 'length' },
  o: { kind: 'weight', which: true }, k: { kind: 'weight' }, b: { kind: 'weight', build: [1, 2, 5, 10, 20] }, e: { kind: 'weight', base: '-' }, z: { kind: 'weight', base: '+' },
  s: { kind: 'story', base: '+' }, n: { kind: 'story', base: '-' }, y: { kind: 'story', base: 'x' },
  // Odd and even: is a number odd or even (`words` names the two answers), and which of four numbers is.
  i: { kind: 'parity', which: true, words: 'oddEven', pick: true }, a: { kind: 'parity', pick: true },
  // Number patterns: counting on, counting back, and a gap in the middle.
  f: { kind: 'pattern' }, v: { kind: 'pattern' }, q: { kind: 'pattern' },
  // A bar chart of flowers: how many in one bar, how many more, how many together.
  m: { kind: 'graph' },
};
/** The unit written after the answer. */
export const unitOf = (op) => (ASKS[op]?.which ? '' : ASKS[op]?.kind === 'weight' ? ' kg' : ASKS[op]?.kind === 'length' ? ' cm' : '');
/** One text from a list or a table, by the second number of a question. */
export const pickText = (x, b) => (x && typeof x === 'object' ? x[b] : x);
/** Every sign that can be in the name of a sum. */
export const OPS = ['+', '-', 'x', 't', ...Object.keys(ASKS)];
/** Whether a picture hangs beside the dragon for it. */
export const pictured = (op) => !!ASKS[op] && ASKS[op].kind !== 'story';
/** The most pieces a child can put down for one answer. */
export const MOST = 10;

const range = (a, b, step = 1) => Array.from({ length: Math.floor((b - a) / step) + 1 }, (_, i) => a + i * step);
const pairs = (as, bs, ok = () => true) => as.flatMap((a) => bs.filter((b) => ok(a, b)).map((b) => [a, b]));
const some = (facts, n) => facts.map((f) => [((f[0] * 73 + f[1] * 151) * 2654435761) % 4294967296, f]).sort((x, y) => x[0] - y[0]).slice(0, n).map(([, f]) => f);
const ORDERS = [[0, 1, 2], [1, 2, 0], [2, 0, 1], [0, 2, 1], [2, 1, 0], [1, 0, 2]];
/** Three lengths or heights to compare. The first six differ a lot, the other six only a little. */
export const sizes = (a) => ORDERS[a % 6].map((n) => (a < 6 ? [4, 7, 10] : [6, 7, 8])[n]);
/** What is on the scales: pairs of [heavier, lighter]. With three things, two weighings tell it all. */
export const weighings = (a) => { if (a > 5) return [[a % 2, 1 - (a % 2)]]; const [heavy, middle, light] = [2, 1, 0].map((n) => ORDERS[a].indexOf(n)); return [[heavy, middle], [middle, light]]; };
const most = (list, sign) => list.indexOf(Math[sign > 0 ? 'max' : 'min'](...list));

/** Four numbers for "which one is even?" (b = 0) or "which one is odd?" (b = 1): exactly one fits. Up to 20 for `a` below 40, up to 100 above. */
export function quad(a, b) {
  const top = a < 40 ? 20 : 99, r = (n) => ((a * 7919 + n * 104729 + 13) * 2654435761 % 4294967296) / 4294967296, fit = (n) => n % 2 === (b ? 1 : 0), out = [];
  let n = 0; const one = () => Math.max(1, Math.floor(r(n++) * top) + 1);
  let yes = one(); while (!fit(yes)) yes = one(); out.push(yes); while (out.length < 4) { const x = one(); if (!fit(x) && !out.includes(x)) out.push(x); }
  return out.sort((x, y) => x - y);
}
/** The flowers in the three bars of a chart: red, blue and yellow, 1 to 10 each, all different. */
export function bars(a) { const r = (n) => ((a * 2654435761 + n * 40503) % 4294967296) / 4294967296, out = []; for (let n = 0; out.length < 3; n++) { const x = 1 + Math.floor(r(n) * 10); if (!out.includes(x)) out.push(x); } return out; }
/** Which bars a chart question is about: 0 to 2 one bar, 10 to 15 how many more (first minus second), 20 to 22 together. */
export const GRAPH = { 10: [0, 1], 11: [0, 2], 12: [1, 2], 13: [1, 0], 14: [2, 0], 15: [2, 1], 20: [0, 1], 21: [0, 2], 22: [1, 2] };
/** The numbers in a pattern, with null where the answer goes. */
export function row(op, a, b) { const step = op === 'v' ? -b : b, all = [0, 1, 2, 3, 4].slice(0, op === 'q' ? 5 : 4).map((n) => a + n * step); if (op === 'q') all[2] = null; else all[3] = null; return all; }

export function answerOf(op, a, b) {
  if (op === 'i') return a % 2; if (op === 'a') return quad(a, b).find((n) => n % 2 === b);
  if (op === 'f') return a + 3 * b; if (op === 'v') return a - 3 * b; if (op === 'q') return a + 2 * b;
  if (op === 'm') { const c = bars(a), p = GRAPH[b]; return b < 3 ? c[b] : b < 20 ? c[p[0]] - c[p[1]] : c[p[0]] + c[p[1]]; }
  if (op === 't') return addMinutes(a, b); if (op === 'h') return b - a; if (op === 'w') return most(sizes(a), b % 2 ? -1 : 1);
  if (op === 'o') { const w = weighings(a); return b ? w.at(-1)[1] : w[0][0]; }
  const sum = ASKS[op]?.base ?? op; return sum === '+' ? a + b : sum === '-' ? a - b : sum === 'x' ? a * b : a;
}

const SMALLER = { 100: [50, 50], 50: [20, 20, 10], 20: [10, 10], 10: [5, 5], 5: [2, 2, 1], 2: [1, 1] };
/** An amount of money in coins and notes, large to small. Every `v` changes one more of them. */
export function money(a, v = 0) {
  const out = []; for (const n of [100, 50, 20, 10, 5, 2, 1]) while (a >= n) { out.push(n); a -= n; }
  for (let i = 0; i < v; i++) { const at = out.findIndex((n, k) => n > 1 && k >= i); if (at >= 0) out.splice(at, 1, ...SMALLER[out[at]]); } return out.sort((x, y) => y - x);
}
/** From one number up to another, by way of the next ten: 13 to 20 is 7, 37 to 100 is 3 and 60. */
export const up = (from, to) => { const ten = Math.ceil(from / 10) * 10, stops = [...new Set([ten, Math.floor(to / 10) * 10, to])].filter((n) => n > from && n <= to).sort((x, y) => x - y); return stops.map((n, i) => n - (i ? stops[i - 1] : from)); };

const even = (top) => (a, b) => (a + b) / top, one = (top) => (a) => a / top, PIC = 1.6, BUILD = 2.6, STORY = 2.4;
export const MEASURE_SKILLS = [
  // Money
  { id: 'coin1', op: 'c', slow: PIC, facts: pairs(range(3, 20), [0, 1], (a, v) => money(a, v).length > 1), hard: (a, v) => a / 28 + v * 0.2 },
  { id: 'coin2', op: 'c', slow: 2, facts: some(pairs(range(21, 99), [1, 2]), 40), hard: (a, v) => a / 160 + (v - 1) * 0.3 },
  { id: 'pay1', op: 'p', slow: BUILD, facts: pairs(range(3, 20), [1]), hard: one(20) },
  { id: 'pay2', op: 'p', slow: BUILD, facts: some(pairs(range(21, 99), [2]), 30), hard: one(100) },
  { id: 'buy1', op: 'u', slow: PIC, facts: some(pairs(range(2, 12), range(2, 12), (a, b) => a + b > 6), 30), hard: even(24) },
  { id: 'buy2', op: 'u', slow: 3, facts: some(pairs(range(11, 70), range(5, 60), (a, b) => a + b <= 100 && a + b > 25), 30), hard: even(100) },
  { id: 'chg1', op: 'g', slow: 2, facts: [...pairs([10], range(2, 9)), ...pairs([20], range(6, 19))], hard: (a, b) => (a > 10 ? 0.3 : 0) + (a - b) / 24 },
  { id: 'chg2', op: 'g', slow: 3, facts: some([...pairs([50], range(12, 49)), ...pairs([100], range(35, 98))], 30), hard: (a, b) => (a > 50 ? 0.35 : 0) + (b % 10 ? 0.3 : 0) + (a - b) / 200 },
  // Length
  { id: 'long1', op: 'w', slow: PIC, facts: pairs(range(0, 11), [0, 1]), hard: (a, b) => (a > 5 ? 0.5 : 0) + b * 0.2 },
  { id: 'tall1', op: 'w', slow: PIC, facts: pairs(range(0, 11), [2, 3]), hard: (a, b) => (a > 5 ? 0.5 : 0) + (b - 2) * 0.2 },
  { id: 'ruler1', op: 'r', slow: PIC, facts: pairs(range(2, 15), [0]), hard: one(16) },
  { id: 'ruler2', op: 'r', slow: 2, facts: some(pairs(range(3, 12), range(1, 6), (a, b) => a + b <= 15), 30), hard: (a, b) => (a + b - 4) / 11 },
  { id: 'cut1', op: 'l', slow: BUILD, facts: pairs(range(3, 20), [1]), hard: one(20) },
  { id: 'diff1', op: 'd', slow: 2, facts: some(pairs(range(4, 15), range(2, 13), (a, b) => a > b), 30), hard: (a, b) => (a - b) / 24 + b / 24 },
  { id: 'join1', op: 'j', slow: 3, facts: some(pairs(range(4, 60), range(3, 40), (a, b) => a + b <= 100 && a + b > 12), 30), hard: even(100) },
  { id: 'metre1', op: 'h', slow: 2, facts: pairs(range(10, 95, 5), [100]), hard: (a) => (a % 10 ? 0.45 : 0) + (100 - a) / 250 },
  // Weight
  { id: 'heavy1', op: 'o', slow: 2.4, facts: pairs(range(0, 11), [0, 1]), hard: (a, b) => (a > 5 ? 0 : 0.5) + b * 0.2 },
  { id: 'kilo1', op: 'k', slow: PIC, facts: pairs(range(1, 20), [20]), hard: (a) => (a % 5 ? 0.3 : 0) + a / 40 },
  { id: 'kilo2', op: 'k', slow: 2, facts: pairs(range(5, 95, 5), [100]), hard: (a) => (a % 10 ? 0.5 : 0) + a / 250 },
  { id: 'weigh1', op: 'b', slow: BUILD, facts: pairs(range(3, 20), [1]), hard: one(20) },
  { id: 'weigh2', op: 'b', slow: BUILD, facts: some(pairs(range(21, 60), [2]), 24), hard: (a) => (a - 15) / 45 },
  { id: 'less1', op: 'e', slow: 2, facts: some(pairs(range(6, 20), range(2, 17), (a, b) => a - b > 1), 30), hard: (a, b) => a / 30 + Math.min(b, a - b) / 30 - 0.1 },
  { id: 'less2', op: 'e', slow: 3, facts: some(pairs(range(25, 99), range(11, 60), (a, b) => a - b > 4), 24), hard: (a, b) => (a % 10 < b % 10 ? 0.5 : 0) + a / 220 },
  { id: 'both1', op: 'z', slow: 2.4, facts: some(pairs(range(5, 60), range(4, 40), (a, b) => a + b <= 100 && a + b > 14), 30), hard: even(100) },
  // Stories
  { id: 'tale1', op: 's', slow: STORY, facts: some(pairs(range(3, 12), range(2, 9), (a, b) => a + b > 6), 30), hard: (a, b) => (a + b - 4) / 18 },
  { id: 'tale2', op: 'n', slow: STORY, facts: some(pairs(range(6, 20), range(2, 11), (a, b) => a - b > 1), 30), hard: (a, b) => a / 30 + Math.min(b, a - b) / 30 - 0.1 },
  { id: 'tale3', op: 's', slow: 4, facts: some(pairs(range(21, 70), range(6, 39), (a, b) => a + b <= 100), 30), hard: (a, b) => (a % 10 + b % 10 >= 10 ? 0.5 : 0) + (a + b) / 220 },
  { id: 'tale4', op: 'n', slow: 4, facts: some(pairs(range(25, 99), range(6, 50), (a, b) => a - b > 4), 30), hard: (a, b) => (a % 10 < b % 10 ? 0.5 : 0) + a / 220 },
  { id: 'tale5', op: 'y', slow: STORY, facts: pairs(range(2, 10), [2, 3, 4, 5, 10]), hard: (a, b) => (a - 1) / 14 + (b === 2 || b === 10 || b === 5 ? 0 : 0.3) },
  { id: 'tale6', op: 'y', slow: 3, facts: pairs(range(2, 9), [6, 7, 8, 9]), hard: (a) => (a - 1) / 9 },
  // Odd and even
  { id: 'par1', op: 'i', slow: PIC, facts: pairs(range(1, 20), [0]), hard: (a) => (a < 11 ? 0 : 0.4) + (a % 2) * 0.1 + a / 100 },
  { id: 'pick1', op: 'a', slow: PIC, facts: pairs(range(0, 39), [0, 1]), hard: (a, b) => b * 0.25 + a / 90 },
  { id: 'par2', op: 'i', slow: PIC, facts: some(pairs(range(21, 99), [0]), 40), hard: (a) => a / 120 },
  { id: 'pick2', op: 'a', slow: 2, facts: pairs(range(40, 69), [0, 1]), hard: (a, b) => b * 0.2 + (a - 40) / 60 },
  // Patterns: start and step
  { id: 'row2', op: 'f', slow: PIC, facts: [...pairs(range(0, 12), [2]), ...pairs([0, 10, 20, 30, 40, 50, 60], [10])], hard: (a, b) => (b === 10 ? 0.3 : 0) + a / 100 },
  { id: 'row5', op: 'f', slow: PIC, facts: [...pairs(range(0, 60, 5), [5]), ...pairs([3, 4, 7, 12, 21, 36], [10])], hard: (a, b) => (b === 10 ? 0.5 : 0.1) + a / 150 },
  { id: 'back1', op: 'v', slow: 2, facts: [...pairs(range(10, 20), [1, 2]), ...pairs(range(40, 100, 10), [10])], hard: (a, b) => (b === 2 ? 0.5 : 0) + a / 150 },
  { id: 'gap1', op: 'q', slow: 2, facts: [...pairs(range(0, 10), [2]), ...pairs(range(0, 40, 5), [5]), ...pairs(range(0, 50, 10), [10])], hard: (a, b) => (b === 2 ? 0 : b === 5 ? 0.3 : 0.15) + a / 120 },
  { id: 'row3', op: 'f', slow: 2, facts: [...pairs(range(0, 12, 3), [3]), ...pairs(range(0, 16, 4), [4]), ...pairs([1, 2, 5, 7], [3, 4])], hard: (a, b) => (b === 4 ? 0.3 : 0) + (a % b ? 0.4 : 0) + a / 80 },
  // Bar charts
  { id: 'graph1', op: 'm', slow: PIC, facts: pairs(range(0, 19), [0, 1, 2]), hard: (a, b) => bars(a)[b] / 11 },
  { id: 'graph2', op: 'm', slow: 2.4, facts: pairs(range(0, 39), [10, 11, 12, 13, 14, 15], (a, b) => answerOf('m', a, b) > 0), hard: (a, b) => answerOf('m', a, b) / 10 },
  { id: 'graph3', op: 'm', slow: 2.4, facts: pairs(range(0, 29), [20, 21, 22]), hard: (a, b) => answerOf('m', a, b) / 20 },
].map((s) => ({ ...s, kind: ASKS[s.op].kind }));

/** Stories for each sign; how many there are is the same in every language. */
export const TALES = 8;

/** Four answers to pick from, with the mistakes that belong to the question. For a choice between things: all of them. */
export function pictureChoices({ op, a, b, answer }, random = Math.random) {
  if (op === 'i') return [0, 1]; if (op === 'a') return quad(a, b);
  if (ASKS[op].which) return op === 'o' && a > 5 ? [0, 1] : [0, 1, 2];
  if (ASKS[op].kind === 'pattern') { const step = b, pool = [...new Set([answer + step, answer - step, answer + 1, answer - 1, answer + 2 * step, answer + 10])].filter((n) => n >= 0 && n !== answer); return [answer, ...pool.sort(() => random() - 0.5).slice(0, 3)].sort((x, y) => x - y); }
  const s = random() < 0.5 ? 1 : -1, ten = answer > 14 ? [answer + 10 * s, answer - 10 * s] : [];
  const slips = op === 'c' ? [money(a, b).length, answer + s, answer - s, ...ten, answer + 5] : op === 'r' ? [b ? a + b : a + 1, answer + s, answer - s, answer + 2 * s] : op === 'k' ? (b > 20 ? [answer + 5 * s, answer - 5 * s, answer + 10 * s, answer - 10 * s] : [answer + s, answer - s, answer + 5 * s, answer + 2 * s])
    : op === 'h' ? [answer + 10 * s, answer - 10 * s, answer + 5, a] : [...ten, answer + s, answer - s, ASKS[op].base === '-' ? a + b : Math.abs(a - b), answer + 2 * s];
  const pool = [...new Set(slips)].filter((n) => n > 0 && n <= 120 && n !== answer); for (let n = 1; pool.length < 3; n++) if (n !== answer && !pool.includes(n)) pool.push(n);
  return [answer, ...pool.slice(0, 3)].sort((x, y) => x - y);
}

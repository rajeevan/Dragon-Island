// Splitting a hard sum into two easy ones, the way it is taught at school: 48 + 12 is 48 + 10, and then + 2.
const answer = (op, a, b) => (op === '+' ? a + b : op === '-' ? a - b : a * b);
/** A small sum with one number left out. `ask` names it: the `b` in 8 + ? = 10, or the answer `c`. `whole` puts the answer in front: 12 = 10 + ?. `part` is what it is about on the board. */
const step = (say, part, op, a, b, ask = 'c', whole = false) => { const c = answer(op, a, b); return { say, part, op, a, b, c, ask, whole, want: ask === 'b' ? b : c }; };

/** The guided way through a sum: which number is split, in which two parts, and three small steps. Null when it is easy enough as it is. */
export function split(op, a, b) {
  if (op === 'x') {
    // 7 x 8 is 5 x 8 and 2 x 8. Three and four times start from the double.
    const x = a > 5 ? 5 : a > 2 && b > 3 ? 2 : 0; if (!x || a > 9 || b > 9) return null;
    return { of: a, parts: [x, a - x], known: true, steps: [step('partOne', 0, 'x', x, b), step('partTwo', 1, 'x', a - x, b), step('both', 2, '+', x * b, (a - x) * b)] };
  }
  const plus = op === '+', ones = b % 10;
  if (b > 10 && ones) { const mid = answer(op, a, b - ones); return { of: b, parts: [b - ones, ones], steps: [step('tens', 2, '+', b - ones, ones, 'b', true), step('partOne', 0, op, a, b - ones), step('partTwo', 1, op, mid, ones)] }; }
  // 8 + 5 goes by way of 10: first 2, then 3.
  const x = plus ? (10 - a % 10) % 10 : a % 10; if (b > 9 || b < 4 || !x || x >= b) return null;
  return { of: b, parts: [x, b - x], steps: [step('toTen', 0, op, a, x, 'b'), step('howMore', 1, '+', x, b - x, 'b', true), step('partTwo', 1, op, answer(op, a, x), b - x)] };
}
/** Four answers for one step. */
export function options({ want }) {
  const far = want > 20 ? [10, -10, 1, -1] : [1, -1, 2, -2, 3]; return [want, ...far.map((d) => want + d).filter((n) => n > 0 || (n === 0 && want < 3)).slice(0, 3)].sort((x, y) => x - y);
}

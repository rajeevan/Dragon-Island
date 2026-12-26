// The bow and arrow puzzle: a sum with open places, and six numbers to choose from. Any numbers that make the sum right will do.
import { SKILLS } from './learn.js';

export const TARGETS = 6;
const pick = (list, random) => list[Math.floor(random() * list.length)];
const mix = (list, random) => { const a = [...list]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const apply = (op, x, y) => (op === '+' ? x + y : op === '-' ? x - y : x * y);

/** What the sum comes to with these numbers in it. */
export const worth = ({ op, start }, numbers) => (start === null ? numbers.slice(1).reduce((x, y) => apply(op, x, y), numbers[0]) : numbers.reduce((x, y) => apply(op, x, y), start));
/** The places of the targets that solve it together with what was `hit` already, or null. */
export function solution(p, hit = []) {
  if (p.slots === 1) { const i = p.numbers.findIndex((n) => worth(p, [n]) === p.goal); return i >= 0 && hit.every((h) => h === i) ? [i] : null; }
  for (let i = 0; i < p.numbers.length; i++) for (let j = i + 1; j < p.numbers.length; j++) if (hit.every((h) => h === i || h === j) && worth(p, [p.numbers[i], p.numbers[j]]) === p.goal) return [i, j];
  return null;
}

/** Clean puzzles in a row, and the level of the skill, before both numbers are left open. */
export const CLEAN = 2, READY = 0.7;

/** A puzzle about one of the skills of a lesson. At first one number is to be found: 8 + ? = 14, or 83 - 40 - ? = 36. With `both(skill)` two are: ? + ? = 14, or 83 - ? - ? = 36.
    `lead` is what is written in front, `start` what it comes to (null when nothing is there), and `slots` how many numbers are open. */
export function puzzle({ skill }, both = () => false, random = Math.random) {
  const id = pick([skill].flat(), random), s = SKILLS.find((x) => x.id === id), { op } = s, slots = both(id) ? 2 : 1;
  const [a, b] = pick(s.facts.filter(([x, y]) => (op === 'x' ? x > 1 && x < 10 : op === '+' && !/100|both/.test(id) ? x + y > 4 : id === 'tens-' ? y > 20 : y > 2)), random);
  const open = op === 'x' || (op === '+' && !/100|both/.test(id)); // both numbers can be the open ones
  // Otherwise the second number is found in two parts, as when splitting: 47 is 40 and 7, and 13 - 5 goes by way of 10.
  const ten = op === '+' ? (10 - a % 10) % 10 : a % 10, first = id === 'tens-' ? 10 * (1 + Math.floor(random() * (b / 10 - 1))) : b > 10 && b % 10 ? b - b % 10 : ten && ten < b ? ten : 1 + Math.floor(random() * (b - 1));
  let parts = open ? [a, b] : [first, b - first], lead = open ? [] : [a]; const goal = worth({ op, start: open ? null : a }, parts);
  if (slots === 1) { if (open) { if (random() < 0.5) parts.reverse(); lead = [parts[0]]; parts = [parts[1]]; } else if (/both/.test(id)) { lead = [a, first]; parts = [b - first]; } else parts = [b]; }
  const numbers = [...parts], top = op === 'x' ? 10 : 99, start = lead.length ? worth({ op, start: null }, lead) : null;
  const near = parts.map((n) => mix(n % 10 || op === 'x' || (n === 10 && b <= 10) ? [n - 1, n + 1, n - 2, n + 2, n + 3, n - 3] : [n - 10, n + 10, n - 20, n + 20, n + 30], random));
  const add = (n) => { if (numbers.length < TARGETS && n >= (op === 'x' ? 2 : 1) && n <= top && !numbers.includes(n)) numbers.push(n); };
  for (let i = 0; i < 6; i++) for (const list of near) if (list[i] !== undefined) add(list[i]);
  for (let n = 2; numbers.length < TARGETS; n++) add(n);
  return { op, lead, start, slots, goal, numbers: mix(numbers, random) };
}

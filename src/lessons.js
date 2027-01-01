// What each stop teaches, in order: six stops for each island. A list of skills mixes them.
// `from` and `upto` leave out easier or harder sums. `forms` are the ways a sum is asked in the first and the second half, from Mystery Island on (MISSING_FROM).
// Every stop is short. Sums a child has not had yet come first, and what is left out or went wrong returns in later stops.
import { SKILLS } from './learn.js';
const M = ['missing', 'answer'], F = ['match', 'missing'], MM = ['missing', 'missing'];
export const LESSONS = [
  // Dragon Island
  { skill: 'add10', upto: 0.4 }, { skill: 'add10' }, { skill: 'sub10' }, { skill: 'add20' }, { skill: 'sub20' }, { skill: ['add20', 'sub20'] },
  // Jungle Island: practice up to 20
  { skill: ['add10', 'sub10'], from: 0.4 }, { skill: ['add10', 'add20'], from: 0.3 }, { skill: 'sub20', from: 0.3 }, { skill: 'add20', from: 0.3 }, { skill: ['add10', 'sub10'], from: 0.4 }, { skill: ['add10', 'sub10', 'add20', 'sub20'], from: 0.35 },
  // Farm Island: more practice up to 20
  { skill: ['add10', 'sub10'], from: 0.3 }, { skill: 'add20', from: 0.2 }, { skill: 'sub20', from: 0.2 }, { skill: ['add20', 'sub20'] }, { skill: 'sub20', from: 0.4 }, { skill: ['add20', 'sub20'], from: 0.4 },
  // Volcano Island
  { skill: 'tens+' }, { skill: 'tens-' }, { skill: 'add100' }, { skill: 'sub100' }, { skill: 'both+' }, { skill: 'both-' },
  // Market Island: practice up to 100
  { skill: ['tens-', 'sub100'] }, { skill: ['add20', 'add100'], from: 0.2 }, { skill: 'both+' }, { skill: ['tens+', 'add100'] }, { skill: ['sub20', 'sub100'], from: 0.2 }, { skill: ['both+', 'both-'], from: 0.2 },
  // Candy Island: more practice up to 100
  { skill: ['tens+', 'tens-'] }, { skill: ['add100', 'sub100'], from: 0.2 }, { skill: 'both+', from: 0.2 }, { skill: 'both-', from: 0.2 }, { skill: ['add20', 'sub20', 'add100', 'sub100'], from: 0.3 }, { skill: ['both+', 'both-'], from: 0.3 },
  // Odd and Even Caves: pairs, and the last digit
  { skill: 'par1', upto: 0.3 }, { skill: 'par1' }, { skill: 'pick1' }, { skill: 'par2' }, { skill: 'pick2' }, { skill: ['par1', 'par2', 'pick1', 'pick2'], from: 0.2 },
  // Money Island: whole amounts only
  { skill: 'coin1' }, { skill: 'pay1' }, { skill: 'coin2' }, { skill: ['buy1', 'pay2'] }, { skill: 'chg1' }, { skill: ['chg2', 'buy2', 'pay2'] },
  // Mystery Island: which number is missing? 7 + ? = 15
  { skill: 'add20', from: 0.2, forms: MM }, { skill: 'sub20', from: 0.2, forms: MM }, { skill: ['tens+', 'tens-'], forms: MM }, { skill: 'add100', forms: MM }, { skill: 'sub100', forms: MM }, { skill: ['add20', 'sub20', 'add100', 'sub100'], from: 0.3, forms: MM },
  // Snow Island: the first tables. Everything before it is plus, minus, odd and even, 54 stops long.
  { skill: 'x2' }, { skill: 'x10' }, { skill: 'x5' }, { skill: 'x3' }, { skill: 'x4' }, { skill: ['x2', 'x3', 'x4', 'x5', 'x10'] },
  // Pattern Reef: counting on and back in steps, and the gap in a row
  { skill: 'row2' }, { skill: 'row5' }, { skill: 'back1' }, { skill: 'gap1' }, { skill: 'row3' }, { skill: ['row2', 'row5', 'back1', 'gap1', 'row3'], from: 0.2 },
  // Crystal Island: practice of the first tables, also backwards
  { skill: ['x5', 'x10'], forms: F }, { skill: ['x3', 'x4'], forms: M }, { skill: ['x2', 'x5'], forms: M }, { skill: ['both+', 'both-'], from: 0.3 }, { skill: ['x3', 'x4', 'x5'], forms: ['match', 'missing'] }, { skill: ['x2', 'x3', 'x4', 'x5', 'x10'], from: 0.25 },
  // Measuring Island: comparing, a ruler, and centimetres to a metre
  { skill: ['long1', 'tall1'] }, { skill: 'ruler1' }, { skill: 'cut1' }, { skill: 'ruler2' }, { skill: 'diff1' }, { skill: ['join1', 'metre1'] },
  // Graph Garden: reading a bar chart of flowers
  { skill: 'graph1', upto: 0.5 }, { skill: 'graph1' }, { skill: 'graph3' }, { skill: 'graph2', upto: 0.5 }, { skill: 'graph2' }, { skill: ['graph1', 'graph2', 'graph3'], from: 0.2 },
  // Star Island
  { skill: 'x6' }, { skill: 'x9' }, { skill: ['x3', 'x6', 'x9'] }, { skill: 'x7' }, { skill: 'x8' }, { skill: ['x3', 'x4', 'x6', 'x7', 'x8', 'x9'] },
  // Weight Island: heavier and lighter, and kilos
  { skill: 'heavy1' }, { skill: 'kilo1' }, { skill: 'weigh1' }, { skill: 'less1' }, { skill: ['kilo2', 'weigh2'] }, { skill: ['both1', 'less2'] },
  // Clock Island: telling time and elapsed time on a 12-hour clock.
  { skill: 'clk1', forms: ['answer', 'answer'] }, { skill: 'clk2', forms: ['answer', 'answer'] }, { skill: 'clk3', forms: ['answer', 'answer'] },
  { skill: 'clk4', forms: ['answer', 'answer'] }, { skill: 'clk5', forms: ['answer', 'answer'] }, { skill: ['clk3', 'clk4', 'clk5'], forms: ['answer', 'answer'] },
  // Story Island: the child finds out what kind of sum it is
  { skill: ['tale1', 'tale2'] }, { skill: 'tale5' }, { skill: ['tale1', 'tale2', 'tale5'], from: 0.3 }, { skill: ['tale3', 'tale4'] }, { skill: ['tale5', 'tale6'], from: 0.3 }, { skill: ['tale3', 'tale4', 'tale5', 'tale6'], from: 0.3 },
];
export const PER_ISLAND = 6;
/** Sums in one stop: one for each piece. A mistake adds one more, but never more than EXTRA. */
export const SUMS = 8, EXTRA = 2;
/** How a stop asks when its lesson does not say. Only sums that no longer need pictures are asked in another way. */
/** The first stop of Mystery Island, halfway through the game. Before it every sum is asked straight (3 + 4 = ?): no missing numbers (3 + ? = 7) and no "which one makes 7?". */
export const MISSING_FROM = LESSONS.findIndex((l) => l.forms === MM);
export const formsOf = (stop) => (stop < MISSING_FROM ? ['answer', 'answer'] : LESSONS[stop].forms ?? ['answer', stop % 2 ? 'missing' : 'match']);
const kindOf = new Map(SKILLS.map((s) => [s.id, s.kind])), kinds = LESSONS.map((l) => new Set([l.skill].flat().map((id) => kindOf.get(id))));
/** The first stop of every kind of sum: tables, clocks, money and so on. Until a child gets there, that kind is not asked anywhere, not even to look back. */
export const FROM = Object.fromEntries([...new Set(kindOf.values())].map((k) => [k, kinds.findIndex((x) => x.has(k))]));
export const CLOCKS_FROM = FROM.clock, TABLES_FROM = FROM.table;
/** The kinds that are still to come for a child who finished `done` stops. */
export const ahead = (done) => new Set(Object.keys(FROM).filter((k) => FROM[k] > done));
/** Whether something big hangs beside the dragon during a stop: the clock, or a picture. */
export const hangs = (stop) => !!kinds[stop] && [...kinds[stop]].some((k) => ['clock', 'money', 'length', 'weight', 'parity', 'pattern', 'graph'].includes(k));
/** Every second stop ends with the bow and arrow puzzle in place of its last sum. That needs plain sums. */
export const shoots = (stop) => stop % 2 === 1 && [...kinds[stop]].every((k) => k === 'sum' || k === 'table');
/** Everything that came before a stop, to look back at. */
export const before = (stop) => [...new Set(LESSONS.slice(0, stop).flatMap((l) => l.skill))];

// What each stop teaches, in order: six stops for each island. A list of skills mixes them.
// `from` and `upto` leave out easier or harder sums. `forms` are the ways a sum is asked in the first and the second half.
// Every stop is short. Sums a child has not had yet come first, and what is left out or went wrong returns in later stops.
const M = ['missing', 'answer'], F = ['match', 'missing'];
export const LESSONS = [
  // Dragon Island
  { skill: 'add10', upto: 0.4 }, { skill: 'add10' }, { skill: 'sub10' }, { skill: 'add20' }, { skill: 'sub20' }, { skill: ['add20', 'sub20'] },
  // Jungle Island: practice up to 20
  { skill: ['add10', 'sub10'], from: 0.4 }, { skill: ['add10', 'add20'], from: 0.3 }, { skill: 'sub20', from: 0.3, forms: M }, { skill: 'add20', from: 0.3, forms: M }, { skill: ['add10', 'sub10'], from: 0.4, forms: F }, { skill: ['add10', 'sub10', 'add20', 'sub20'], from: 0.35 },
  // Farm Island: more practice up to 20
  { skill: ['add10', 'sub10'], from: 0.3 }, { skill: 'add20', from: 0.2, forms: M }, { skill: 'sub20', from: 0.2 }, { skill: ['add20', 'sub20'], forms: F }, { skill: 'sub20', from: 0.4, forms: M }, { skill: ['add20', 'sub20'], from: 0.4 },
  // Volcano Island
  { skill: 'tens+' }, { skill: 'tens-' }, { skill: 'add100' }, { skill: 'sub100' }, { skill: 'both+' }, { skill: 'both-' },
  // Market Island: practice up to 100
  { skill: ['tens-', 'sub100'] }, { skill: ['add20', 'add100'], from: 0.2, forms: M }, { skill: 'both+' }, { skill: ['tens+', 'add100'] }, { skill: ['sub20', 'sub100'], from: 0.2, forms: F }, { skill: ['both+', 'both-'], from: 0.2 },
  // Candy Island: more practice up to 100
  { skill: ['tens+', 'tens-'] }, { skill: ['add100', 'sub100'], from: 0.2 }, { skill: 'both+', from: 0.2 }, { skill: 'both-', from: 0.2 }, { skill: ['add20', 'sub20', 'add100', 'sub100'], from: 0.3, forms: F }, { skill: ['both+', 'both-'], from: 0.3 },
  // Snow Island: the first tables. Everything before it is plus and minus, 36 stops long.
  { skill: 'x2' }, { skill: 'x10' }, { skill: 'x5' }, { skill: 'x3' }, { skill: 'x4' }, { skill: ['x2', 'x3', 'x4', 'x5', 'x10'] },
  // Crystal Island: practice of the first tables, also backwards
  { skill: ['x5', 'x10'], forms: F }, { skill: ['x3', 'x4'], forms: M }, { skill: ['x2', 'x5'], forms: M }, { skill: ['both+', 'both-'], from: 0.3 }, { skill: ['x3', 'x4', 'x5'], forms: ['match', 'missing'] }, { skill: ['x2', 'x3', 'x4', 'x5', 'x10'], from: 0.25 },
  // Star Island
  { skill: 'x6' }, { skill: 'x9' }, { skill: ['x3', 'x6', 'x9'] }, { skill: 'x7' }, { skill: 'x8' }, { skill: ['x3', 'x4', 'x6', 'x7', 'x8', 'x9'] },
  // Clock Island: telling time and elapsed time on a 12-hour clock.
  { skill: 'clk1', forms: ['answer', 'answer'] }, { skill: 'clk2', forms: ['answer', 'answer'] }, { skill: 'clk3', forms: ['answer', 'answer'] },
  { skill: 'clk4', forms: ['answer', 'answer'] }, { skill: 'clk5', forms: ['answer', 'answer'] }, { skill: ['clk3', 'clk4', 'clk5'], forms: ['answer', 'answer'] },
];
export const PER_ISLAND = 6;
/** Sums in one stop: one for each piece. A mistake adds one more, but never more than EXTRA. */
export const SUMS = 8, EXTRA = 2;
/** How a stop asks when its lesson does not say. Only sums that no longer need pictures are asked in another way. */
export const formsOf = (stop) => LESSONS[stop].forms ?? ['answer', stop % 2 ? 'missing' : 'match'];
/** The first stop with a clock. Until a child gets there, clock sums are not asked anywhere. */
export const CLOCKS_FROM = LESSONS.findIndex((l) => [l.skill].flat().some((id) => id.startsWith('clk')));
/** Every second stop ends with the bow and arrow puzzle in place of its last sum. */
export const shoots = (stop) => stop % 2 === 1 && stop < CLOCKS_FROM;
/** The first stop with a table. Until a child gets there, tables are not asked anywhere, not even to look back. */
export const TABLES_FROM = LESSONS.findIndex((l) => [l.skill].flat().some((id) => id[0] === 'x'));
/** Everything that came before a stop, to look back at. */
export const before = (stop) => [...new Set(LESSONS.slice(0, stop).flatMap((l) => l.skill))];

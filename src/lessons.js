// What each stop teaches, in order: six stops for each island. A list of skills mixes them.
// `need` is how often every sum must be right before it counts as known, and `upto` leaves out harder ones.
// Sums up to 100 are about a way of working, not about facts to know by heart, so there each one counts once.
export const LESSONS = [
  { skill: 'add10', need: 2, upto: 0.4 }, { skill: 'add10', need: 2 }, { skill: 'sub10', need: 2 }, { skill: 'add20', need: 2 }, { skill: 'sub20', need: 2 }, { skill: 'x2', need: 3 },
  { skill: 'tens+', need: 1 }, { skill: 'tens-', need: 1 }, { skill: 'add100', need: 1 }, { skill: 'sub100', need: 1 }, { skill: 'both+', need: 1 }, { skill: 'both-', need: 1 },
  { skill: 'x10', need: 3 }, { skill: 'x5', need: 3 }, { skill: ['x2', 'x5', 'x10'], need: 1 }, { skill: 'x3', need: 3 }, { skill: 'x4', need: 3 }, { skill: ['x2', 'x3', 'x4', 'x5'], need: 1 },
  { skill: 'x6', need: 3 }, { skill: 'x9', need: 3 }, { skill: ['x3', 'x6', 'x9'], need: 1 }, { skill: 'x7', need: 3 }, { skill: 'x8', need: 3 }, { skill: ['x3', 'x4', 'x6', 'x7', 'x8', 'x9'], need: 1 },
];
export const PER_ISLAND = 6;
/** Questions in one round. After every round something fun happens. */
export const ROUND = 6;

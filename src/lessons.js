// What each stop teaches, in order: six stops for each island. A list of skills mixes them.
export const LESSONS = [
  { skill: 'add10', easy: 0.5 }, { skill: 'add10' }, { skill: 'sub10' }, { skill: 'add20' }, { skill: 'sub20' }, { skill: 'x2' },
  { skill: 'tens+' }, { skill: 'tens-' }, { skill: 'add100' }, { skill: 'sub100' }, { skill: 'both+' }, { skill: 'both-' },
  { skill: 'x10' }, { skill: 'x5' }, { skill: ['x2', 'x5', 'x10'] }, { skill: 'x3' }, { skill: 'x4' }, { skill: ['x2', 'x3', 'x4', 'x5'] },
  { skill: 'x6' }, { skill: 'x9' }, { skill: ['x3', 'x6', 'x9'] }, { skill: 'x7' }, { skill: 'x8' }, { skill: ['x3', 'x4', 'x6', 'x7', 'x8', 'x9'] },
];
export const PER_ISLAND = 6;

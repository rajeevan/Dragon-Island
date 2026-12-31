// What a player is paid, in hearts or stars. Going forward pays; doing the same thing again does not.
//
// `d.earned` is part of the save: `stops` holds how many pieces of each stop were paid (PAID when it was finished),
// `path` holds one bit for every heart taken after a stop, `extra` the boss dragons and side quests, and `review` what the sums from earlier days paid today.
import { PER_ISLAND } from './lessons.js';

/** More wrong picks than this for one sum, and it pays nothing: that is guessing. */
export const WRONGS = 2;
export const PAID = 99, REVIEWS_A_DAY = 6, BONUS = 5, BACK = 5;
const ALL = -1; // every bit of a path is set
/** Harder islands pay more: 1 on the first, 4 on the last. */
const RATES = [1, 2, 2, 2, 3, 3, 3, 3, 4];
export const rate = (stop) => RATES[Math.floor(stop / PER_ISLAND)] ?? RATES.at(-1);

/** The record of what was paid. Saves from before it existed were paid for every stop they finished, and the path after it. */
export function ledger(d) {
  if (!d.earned) { d.earned = { stops: {}, path: {}, review: null }; for (let i = 0; i < d.done; i++) { d.earned.stops[i] = PAID; d.earned.path[i] = ALL; } }
  return d.earned;
}
export const finished = (d, stop) => ledger(d).stops[stop] === PAID;
/** Piece `n` (from 0) of a stop. Leaving halfway and starting again does not pay the same piece twice. A sum that was guessed fills the piece, but pays nothing, now or later. */
export function payPiece(d, stop, n, wrong = 0) { const s = ledger(d).stops; if (n < (s[stop] ?? 0)) return 0; s[stop] = n + 1; return wrong > WRONGS ? 0 : rate(stop); }
export function payStop(d, stop) { if (finished(d, stop)) return 0; ledger(d).stops[stop] = PAID; return BONUS * rate(stop); }
/** Something that is only won once, such as the medal of a boss dragon. `land` tells how much it is worth. */
export function payExtra(d, id, land) { const x = (ledger(d).extra ??= {}); if (x[id]) return 0; x[id] = 1; return BONUS * rate(land * PER_ISLAND); }
export const taken = (d, stop, i) => ((ledger(d).path[stop] ?? 0) & (1 << i)) !== 0;
export function payPath(d, stop, i) { if (taken(d, stop, i)) return 0; const p = ledger(d).path; p[stop] = (p[stop] ?? 0) | (1 << i); return 1; }
/** Sums from earlier days: a little every day, and nothing when a parent switched it off. `bonus` is for finishing the round. */
export function payReview(d, day, bonus = false, wrong = 0) {
  if (d.reviewPays === false || wrong > WRONGS) return 0;
  const e = ledger(d); if (e.review?.day !== day) e.review = { day, n: 0, bonus: false }; const r = e.review;
  if (bonus) { if (r.bonus) return 0; r.bonus = true; return BONUS; }
  if (r.n >= REVIEWS_A_DAY) return 0; r.n++; return 1;
}
/** A small present for coming back on another day, after the child let the dragon sleep. Once for every such break, so at most once a day. */
export const present = (d, day) => !!d.rest?.gift && d.rest.day < day;
export function payBack(d, day) { if (!present(d, day)) return 0; d.rest.gift = false; return BACK; }
/** Playing together: a small reward for each stop finished with friends, at most 11 a day, and nothing when a parent switched it off (plan 4.5). */
export const TOGETHER = 2, TOGETHER_A_DAY = 11;
export function payTogether(d, day) {
  if (d.togetherPays === false) return 0;
  const e = ledger(d); if (e.together?.day !== day) e.together = { day, n: 0 }; const n = Math.min(TOGETHER, TOGETHER_A_DAY - e.together.n);
  if (n <= 0) return 0; e.together.n += n; return n;
}
/** Beating a boss together: a small present, once for each boss (plan 4.5). */
export const BOSS_TOGETHER = 3;
export function payBossTogether(d, land) { const x = (ledger(d).extra ??= {}); if (x[`t${land}`]) return 0; x[`t${land}`] = 1; return BOSS_TOGETHER; }

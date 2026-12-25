// What a player is paid, in hearts or stars. Going forward pays; doing the same thing again does not.
//
// `d.earned` is part of the save: `stops` holds how many pieces of each stop were paid (PAID when it was finished),
// `path` holds one bit for every heart taken after a stop, and `review` what the sums from earlier days paid today.
import { PER_ISLAND } from './lessons.js';

export const PAID = 99, REVIEWS_A_DAY = 6, BONUS = 5;
const ALL = -1; // every bit of a path is set
/** Harder islands pay more: 1 on the first, 4 on the last. */
export const rate = (stop) => Math.floor(stop / PER_ISLAND) + 1;

/** The record of what was paid. Saves from before it existed were paid for every stop they finished, and the path after it. */
export function ledger(d) {
  if (!d.earned) { d.earned = { stops: {}, path: {}, review: null }; for (let i = 0; i < d.done; i++) { d.earned.stops[i] = PAID; d.earned.path[i] = ALL; } }
  return d.earned;
}
export const finished = (d, stop) => ledger(d).stops[stop] === PAID;
/** Piece `n` (from 0) of a stop. Leaving halfway and starting again does not pay the same piece twice. */
export function payPiece(d, stop, n) { const s = ledger(d).stops; if (n < (s[stop] ?? 0)) return 0; s[stop] = n + 1; return rate(stop); }
/** A sum that became known, once: it is never asked for again in the same stop. */
export const payKnown = (d, stop) => (finished(d, stop) ? 0 : 1);
export function payStop(d, stop) { if (finished(d, stop)) return 0; ledger(d).stops[stop] = PAID; return BONUS * rate(stop); }
export const taken = (d, stop, i) => ((ledger(d).path[stop] ?? 0) & (1 << i)) !== 0;
export function payPath(d, stop, i) { if (taken(d, stop, i)) return 0; const p = ledger(d).path; p[stop] = (p[stop] ?? 0) | (1 << i); return 1; }
/** Sums from earlier days: a little every day, and nothing when a parent switched it off. `bonus` is for finishing the round. */
export function payReview(d, day, bonus = false) {
  if (d.reviewPays === false) return 0;
  const e = ledger(d); if (e.review?.day !== day) e.review = { day, n: 0, bonus: false }; const r = e.review;
  if (bonus) { if (r.bonus) return 0; r.bonus = true; return BONUS; }
  if (r.n >= REVIEWS_A_DAY) return 0; r.n++; return 1;
}

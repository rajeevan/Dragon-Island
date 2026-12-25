// The islands were once four. Since then others were built in between, so stops have new numbers.
// Saves carry `route`: which numbering they use. Older ones are renumbered once, and nothing that was earned is lost.
export const ROUTE = 2;
const PER = 6, MOVED = [0, 2, 4, 6];
const at = (stop) => MOVED[Math.floor(stop / PER)] * PER + (stop % PER);
const keys = (o) => Object.fromEntries(Object.entries(o ?? {}).filter(([k]) => +k < MOVED.length * PER).map(([k, v]) => [at(+k), v]));
/** Returns the same save in today's numbering. Islands that are new to this player count as open, and still pay. */
export function upgrade(d) {
  if (!d || (d.route ?? 1) >= ROUTE) return d;
  const done = Math.min(d.done ?? 0, MOVED.length * PER), all = Array.from({ length: done }, (_, i) => i);
  // From before there was a record: everything finished was paid for. See src/earn.js.
  const e = d.earned ?? (done ? { stops: Object.fromEntries(all.map((i) => [i, 99])), path: Object.fromEntries(all.map((i) => [i, -1])), review: null } : null);
  return { ...d, route: ROUTE, done: done ? at(done - 1) + 1 : 0, earned: e && { ...e, stops: keys(e.stops), path: keys(e.path) } };
}

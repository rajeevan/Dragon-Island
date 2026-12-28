// The islands were once four, then seven, then ten, then fourteen. Others were built in between, so stops have new numbers.
// Saves carry `route`: which numbering they use. Older ones are renumbered once, and nothing that was earned is lost.
export const ROUTE = 5;
const PER = 6;
/** For each older numbering: where its islands lie in the next one. Add a row when islands are added in between. */
const MOVED = [[0, 2, 4, 6], [0, 1, 3, 4, 6, 7, 8], [0, 1, 2, 3, 4, 5, 7, 8, 10, 12], [0, 1, 2, 3, 4, 5, 7, 9, 11, 12, 14, 15, 16, 17]];
/** One step, from numbering `route` to the next. */
function step(d, route) {
  const moved = MOVED[route - 1], count = moved.length * PER, at = (stop) => moved[Math.floor(stop / PER)] * PER + (stop % PER);
  const lands = (o) => Object.fromEntries(Object.entries(o ?? {}).map(([k, v]) => [moved[k] ?? k, v]));
  const keys = (o) => Object.fromEntries(Object.entries(o ?? {}).filter(([k]) => +k < count).map(([k, v]) => [at(+k), v]));
  const done = Math.min(d.done ?? 0, count), all = Array.from({ length: done }, (_, i) => i);
  // From before there was a record: everything finished was paid for. See src/earn.js.
  const e = d.earned ?? (done ? { stops: Object.fromEntries(all.map((i) => [i, 99])), path: Object.fromEntries(all.map((i) => [i, -1])), review: null } : null);
  return { ...d, route: route + 1, done: done ? at(done - 1) + 1 : 0, ...(d.rest ? { rest: { ...d.rest, at: at(d.rest.at) } } : {}), earned: e && { ...e, ...(e.extra ? { extra: Object.fromEntries(Object.entries(e.extra).map(([k, v]) => [k[0] + (moved[k.slice(1)] ?? k.slice(1)), v])) } : {}), stops: keys(e.stops), path: keys(e.path) }, ...(d.boss ? { boss: lands(d.boss) } : {}), ...(d.quests ? { quests: lands(d.quests) } : {}), ...(d.monsters ? { monsters: lands(d.monsters) } : {}), ...(d.challenge?.best ? { challenge: { ...d.challenge, best: lands(d.challenge.best) } } : {}) };
}
/** Returns the same save in today's numbering. Islands that are new to this player count as open, and still pay. */
export function upgrade(d) {
  while (d && (d.route ?? 1) < ROUTE) d = step(d, d.route ?? 1);
  return d;
}

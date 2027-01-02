// Notices when a child gets tired, from how the last sums went, and when the time that parents set is over.
// It only ever leads to a suggestion. Like the learning engine, it knows nothing about dragons.

/** Minutes that parents can choose for one session. 0: no set time. */
export const LIMITS = [0, 10, 15, 20, 30];
/** A sum's answers come after a moment, so a quick tap can't pick one by accident. Then the help button waits a few more seconds (parents choose how many), so the child first thinks. */
export const SHOW_ANSWERS = 0.5, HELP_WAITS = [0, 5, 10, 20], HELP_WAIT = 5;
/** Seconds: a longer break than AWAY starts a new session, nobody is sleepy before EARLY because of signs alone, and "a little more" lasts MORE. */
const AWAY = 30 * 60, EARLY = 5 * 60, LONG = 15 * 60, MORE = 5 * 60;
const LOOK = 6; // how many sums the signs are taken from
/** A wrong pick within this many milliseconds was not worked out. */
export const HASTY = 1500;

export class Energy {
  /** `play` is plain JSON that the caller saves: `sec` played in this session, and when that was. */
  constructor(play = {}, { limit = () => 0, now = () => Date.now() } = {}) { this.data = play; this.limit = limit; this.now = now; play.sec ??= 0; play.last ??= 0; this.quiet = 0; this.recent = []; }
  /** Seconds of play. */
  played(sec) { const d = this.data, t = this.now(); if (t - d.last > AWAY * 1000) { d.sec = 0; this.quiet = 0; this.recent = []; } d.sec += sec; d.last = t; }
  /** One solved sum. `pace` is how long this child usually takes for this kind of sum, or null when that is not known yet. */
  note({ wrong = 0, hasty = 0, asked = false, ms = 0, pace = null, slow = false, known = false }) {
    const alone = !wrong && !asked, lag = alone && ms < 120000 && (slow || (pace !== null && ms > Math.max(5000, pace * 1.8)));
    this.recent = [...this.recent, { wrong: wrong ? (known ? 1.5 : 1) : 0, hasty: hasty > 0, asked, lag }].slice(-LOOK);
  }
  /** What stands out in the last sums. */
  get signs() {
    const n = (f) => this.recent.reduce((x, r) => x + Number(r[f]), 0);
    return [['slower', n('lag') >= 3], ['wrong', n('wrong') >= 3], ['hasty', n('hasty') >= 2], ['help', n('asked') >= 3]].filter(([, on]) => on).map(([id]) => id);
  }
  /** One sign alone can also mean that the sums are new. Two together, or one after a long time, mean tired. */
  get tired() { const s = this.signs.length; return s > 1 || (s === 1 && this.data.sec >= LONG); }
  get over() { const m = this.limit(); return m > 0 && this.data.sec >= m * 60; }
  /** Time for a few easy sums. */
  get low() { return this.data.sec >= this.quiet && (this.over || this.tired); }
  /** Whether a break may be suggested after those. */
  get ready() { return this.over || this.data.sec >= EARLY; }
  /** Why, for the parents' report. */
  get why() { return [...this.signs, ...(this.over ? ['time'] : [])]; }
  /** The child plays on, or the easy sums helped: look at new sums only. */
  fresh(more = false) { this.recent = []; if (more) this.quiet = this.data.sec + MORE; }
}

// Analog 12-hour clock helpers: time is minutes since 12:00 (0..719).
const DAY12 = 720;
const pad = (n) => String(n).padStart(2, '0');
export const addMinutes = (m, d) => ((m + d) % DAY12 + DAY12) % DAY12;
export const hourOf = (m) => Math.floor(addMinutes(m, 0) / 60) || 12;
export const minuteOf = (m) => addMinutes(m, 0) % 60;
export const formatTime = (m) => `${hourOf(m)}:${pad(minuteOf(m))}`;

const pickSome = (list, n) => list
  .map((f) => [((f[0] * 73 + f[1] * 151) * 2654435761 % 4294967296), f])
  .sort((a, b) => a[0] - b[0])
  .slice(0, n)
  .map(([, f]) => f);

const HOURS = Array.from({ length: 12 }, (_, i) => i * 60);
const clockFacts = (mins, deltas = [0]) => HOURS.flatMap((h) => mins.flatMap((m) => deltas.map((d) => [h + m, d])));
// Deterministic difficulty from 0 (easiest) to 1 (hardest).
const byHour = (a, b) => ((Math.floor(a / 60) % 12) / 24) + ((a % 60) ? 0.25 : 0) + (b >= 60 ? b / 400 : b / 120);

export const CLOCK_SKILLS = [
  { id: 'clk1', op: 't', facts: clockFacts([0, 30]), hard: byHour },
  { id: 'clk2', op: 't', facts: clockFacts([15, 45]), hard: byHour },
  { id: 'clk3', op: 't', facts: pickSome(clockFacts([5, 10, 20, 25, 35, 40, 50, 55]), 36), hard: (a) => ((a % 60) > 30 ? 0.5 : 0.1) + ((a % 60) / 140) },
  { id: 'clk4', op: 't', slow: 1.5, facts: pickSome(clockFacts([0, 15, 30, 45], [15, 30, 45]), 36), hard: (a, b) => ((a % 60) + b >= 60 ? 0.5 : 0.1) + b / 100 },
  { id: 'clk5', op: 't', slow: 1.3, facts: pickSome(clockFacts([0, 15, 30, 45], [60, 120, 180]), 36), hard: (a, b) => (a + b >= DAY12 ? 0.55 : 0.1) + b / 420 },
];

/** Four distinct 12-hour times (in minutes 0..719) including the right answer. */
export function clockChoices({ a, b, answer }, random = Math.random) {
  const s = random() < 0.5 ? 1 : -1;
  const near = b === 0
    ? [answer + s * 60, answer + s * 30, answer - s * 30, answer - s * 60, answer + s * 15, answer - s * 15, answer + s * 5, answer - s * 5, addMinutes(minuteOf(answer) * 60, hourOf(answer) === 12 ? 0 : hourOf(answer) * 5)]
    : b >= 60
      ? [answer + s * 60, answer - s * 60, answer + s * 30, answer - s * 30, a, answer + 120]
      : [answer + s * 15, answer - s * 15, answer + s * 30, answer - s * 30, answer + s * 60, a, answer + s * 5];
  const pool = [...new Set(near.map((n) => addMinutes(n, 0)))].filter((n) => n !== answer);
  for (let step = 5; pool.length < 3; step += 5) {
    const n = addMinutes(answer, step);
    if (n !== answer && !pool.includes(n)) pool.push(n);
  }
  const third = pool.splice(2 + Math.floor(random() * Math.max(1, pool.length - 2)), 1)[0];
  return [answer, pool[0], pool[1], third].sort((x, y) => x - y);
}

const pt = (cx, cy, r, deg) => {
  const rad = ((deg - 90) * Math.PI) / 180;
  return [cx + Math.cos(rad) * r, cy + Math.sin(rad) * r];
};
function arcPath(cx, cy, r, startDeg, sweepDeg) {
  if (sweepDeg <= 0 || sweepDeg >= 360) return '';
  const [x1, y1] = pt(cx, cy, r, startDeg);
  const [x2, y2] = pt(cx, cy, r, startDeg + sweepDeg);
  const large = sweepDeg > 180 ? 1 : 0;
  return `M${cx} ${cy}L${x1.toFixed(1)} ${y1.toFixed(1)}A${r} ${r} 0 ${large} 1 ${x2.toFixed(1)} ${y2.toFixed(1)}Z`;
}

/** Crisp kid-friendly analog clock SVG. When `showHelp` is on, shows 5-minute labels and (if `showTarget` is true) elapsed sweep arc + target hands. */
export function clockSvg(mins, { add = 0, showHelp = false, showTarget = false, solved = false } = {}) {
  const cx = 90, cy = 90, r = 74, shown = solved ? addMinutes(mins, add) : mins;
  const hDeg = ((shown % DAY12) / 60) * 30;
  const mDeg = minuteOf(shown) * 6;
  const [hx, hy] = pt(cx, cy, 39, hDeg);
  const [mx, my] = pt(cx, cy, 57, mDeg);
  let h = `<svg class="clock-svg" viewBox="-10 -10 200 200" role="img" aria-label="${formatTime(shown)}">`;
  h += `<circle cx="${cx}" cy="${cy}" r="${r + 6}" fill="#cda766"/><circle cx="${cx}" cy="${cy}" r="${r + 2}" fill="#fffaf0" stroke="#5a3418" stroke-width="3.5"/>`;
  if (showHelp && showTarget && add > 0 && !solved) {
    if (add >= 60) {
      h += `<path d="${arcPath(cx, cy, 43, hDeg, (add / 60) * 30)}" fill="rgba(240,96,42,.22)"/>`;
    } else {
      h += `<path d="${arcPath(cx, cy, 60, mDeg, add * 6)}" fill="rgba(31,147,178,.2)"/>`;
    }
    const end = addMinutes(mins, add);
    const [ehx, ehy] = pt(cx, cy, 39, ((end % DAY12) / 60) * 30);
    const [emx, emy] = pt(cx, cy, 57, minuteOf(end) * 6);
    h += `<line x1="${cx}" y1="${cy}" x2="${ehx.toFixed(1)}" y2="${ehy.toFixed(1)}" stroke="#f0602a" stroke-width="6" stroke-linecap="round" stroke-dasharray="4 6" opacity=".5"/>`;
    h += `<line x1="${cx}" y1="${cy}" x2="${emx.toFixed(1)}" y2="${emy.toFixed(1)}" stroke="#1f93b2" stroke-width="4" stroke-linecap="round" stroke-dasharray="4 6" opacity=".5"/>`;
  }
  for (let i = 0; i < 60; i++) {
    const big = i % 5 === 0, [x1, y1] = pt(cx, cy, big ? r - 8 : r - 4, i * 6), [x2, y2] = pt(cx, cy, r - 1, i * 6);
    h += `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="${big ? '#5a3418' : '#cda766'}" stroke-width="${big ? 3 : 1.3}" stroke-linecap="round"/>`;
  }
  for (let n = 1; n <= 12; n++) {
    const [nx, ny] = pt(cx, cy, 55, n * 30);
    h += `<text x="${nx.toFixed(1)}" y="${(ny + 6).toFixed(1)}" text-anchor="middle" font-size="16" fill="#5a3418">${n}</text>`;
    if (showHelp) {
      const [fx, fy] = pt(cx, cy, 85, n * 30);
      h += `<text x="${fx.toFixed(1)}" y="${(fy + 3.5).toFixed(1)}" text-anchor="middle" font-size="8.5" fill="#1f93b2">${n === 12 ? '00' : n * 5}</text>`;
    }
  }
  const hCol = solved ? '#43891c' : '#f0602a', mCol = solved ? '#43891c' : '#1f93b2';
  h += `<line x1="${cx}" y1="${cy}" x2="${hx.toFixed(1)}" y2="${hy.toFixed(1)}" stroke="${hCol}" stroke-width="7.5" stroke-linecap="round"/>`;
  h += `<line x1="${cx}" y1="${cy}" x2="${mx.toFixed(1)}" y2="${my.toFixed(1)}" stroke="${mCol}" stroke-width="4.5" stroke-linecap="round"/>`;
  h += `<circle cx="${cx}" cy="${cy}" r="6" fill="#5a3418"/><circle cx="${cx}" cy="${cy}" r="2.6" fill="#fffaf0"/></svg>`;
  return h;
}

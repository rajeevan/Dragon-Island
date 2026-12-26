// The weekly summary for parents: one week of the diary beside the week before it. It only reads.
import { dayKey } from './history.js';
import { language, lessonName, t } from './lang.js';
import { BOSSES } from './bosses.js';
import { day, factText } from './report.js';

const DAY = 864e5, FEW = 5, LIST = 3;
/** The Monday of the week `back` weeks ago. */
export function mondayKey(ms, back = 0) { const d = new Date(ms); return dayKey(new Date(d.getFullYear(), d.getMonth(), d.getDate() - ((d.getDay() + 6) % 7) - back * 7, 12).getTime()); }
/** Everything that was done from one day up to, but not including, another. */
export function between(history, from, to) {
  const out = { days: 0, sec: 0, n: 0, right: 0, skills: {} };
  for (const [k, d] of Object.entries(history.data.days)) if (k >= from && k < to) {
    const each = Object.entries(d.skills); if (each.length) out.days++; out.sec += d.sec;
    for (const [id, s] of each) { const x = (out.skills[id] ??= { n: 0, right: 0, timed: 0, ms: 0, slow: 0 }); for (const f in x) x[f] += s[f] ?? 0; out.n += s.n; out.right += s.right; }
  }
  return out;
}
const rate = (s) => Math.round((s.right / s.n) * 100), pace = (s) => (s.timed >= FEW ? s.ms / s.timed / 1000 : null);

/** One week in numbers: what got better and what needs practice, compared with the last time the same kind of sum was asked. */
export function weekOf(game, back = 0) {
  const { history } = game, d = game.save.data, now = history.now(), from = mondayKey(now, back), to = mondayKey(now, back - 1), before = mondayKey(now, back + 1);
  const it = between(history, from, to), last = between(history, before, from), past = between(history, '', from), better = [], hard = [], inside = (k) => k >= from && k < to;
  const fresh = Object.keys(it.skills).filter((id) => !past.skills[id]);
  for (const [id, s] of Object.entries(it.skills)) {
    const p = last.skills[id]?.n >= FEW ? last.skills[id] : past.skills[id]; if (s.n < FEW) continue;
    if (p?.n >= FEW) { const a = pace(p), b = pace(s); if (rate(s) >= rate(p) + 8) better.push({ id, kind: 'weekUp', a: rate(p), b: rate(s), by: rate(s) - rate(p) }); else if (a && b && b <= a * 0.85 && a - b >= 0.5) better.push({ id, kind: 'weekFaster', a: a.toFixed(1), b: b.toFixed(1), by: (1 - b / a) * 40 }); }
    if (rate(s) < 75) hard.push({ id, kind: 'weekHard', p: rate(s), by: 100 - rate(s) }); else if (s.slow / s.n >= 0.3) hard.push({ id, kind: 'weekSlow', by: 20 });
  }
  const most = (list) => list.sort((x, y) => y.by - x.by).slice(0, LIST);
  return {
    from, to: dayKey(new Date(`${to}T12:00`).getTime() - DAY), ...it, last, fresh, better: most(better), hard: most(hard),
    medals: Object.entries(d.boss ?? {}).filter(([, k]) => inside(k)).map(([l]) => +l), quests: Object.entries(d.quests ?? {}).filter(([, q]) => inside(q.day)).map(([l]) => +l),
    misses: Object.values(history.data.misses).filter((m) => inside(m.last)).sort((x, y) => y.n - x.n).slice(0, 4),
  };
}
/** Last week is over, there was play in it, and nobody has looked at the summary yet. */
export function weekReady(game) { const now = game.history.now(); return game.save.data.week !== mondayKey(now) && between(game.history, mondayKey(now, 1), mondayKey(now)).n > 0; }

/** `back` 0 is this week and 1 last week; null picks the one with something in it. */
export function weekHtml(game, back = null) {
  back ??= weekOf(game, 0).n || !weekOf(game, 1).n ? 0 : 1; const w = weekOf(game, back), tile = (label, value, was) => `<div><span>${label}</span><b>${value}</b>${w.last.n ? `<small>${t('weekBefore', { n: was })}</small>` : ''}</div>`;
  const names = (l) => new Intl.ListFormat(language(), { type: 'conjunction' }).format(l), say = ({ id, kind, ...x }) => t(kind, { skill: lessonName(id), ...x }), min = (s) => (s ? Math.max(1, Math.round(s / 60)) : 0), list = (l) => `<ul class="tips">${l.map((x) => `<li>${x}</li>`).join('')}</ul>`;
  const good = [...w.better.map(say), ...(w.fresh.length ? [t('weekFirst', { list: names(w.fresh.slice(0, 4).map(lessonName)) })] : []), ...(w.medals.length ? [t('weekMedal', { list: names(w.medals.map((l) => BOSSES[l].name)) })] : []), ...(w.quests.length ? [t('weekQuest', { list: names(w.quests.map((l) => t('lands', {}, l))) })] : [])];
  const todo = [...w.hard.map(say), ...(w.misses.length ? [t('weekSums', { list: w.misses.map(factText).join('; ') })] : [])];
  return `<div class="two">${[1, 0].map((n) => `<button class="stop${n === back ? ' go' : ''}" data-do="week" data-v="${n}" aria-pressed="${n === back}">${t(n ? 'lastWeek' : 'thisWeek')}</button>`).join('')}</div><p class="note">${day(w.from)} – ${day(w.to)}</p>
    ${w.n ? `<div class="tiles">${tile(t('weekDays'), w.days, w.last.days)}${tile(t('weekMin'), min(w.sec), min(w.last.sec))}${tile(t('oSolved'), w.n, w.last.n)}${tile(t('oRight'), `${rate(w)}%`, w.last.n ? `${rate(w.last)}%` : '')}</div>
    <h4>${t('weekBetter')}</h4>${good.length ? list(good) : `<p>${t('weekSame')}</p>`}<h4>${t('weekPractise')}</h4>${todo.length ? list(todo) : `<p>${t('weekFine')}</p>`}` : `<p>${t('weekNone')}</p>`}`;
}

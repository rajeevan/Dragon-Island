// The parents' report. It only reads the diary and the learning engine; it changes nothing.
import { addMinutes, formatTime } from './clock.js';
import { ASKS, answerOf, pickText } from './measures.js';
import { RETURN_AFTER } from './learn.js';
import { language, lessonName, sign, t } from './lang.js';
import { LESSONS, PER_ISLAND } from './lessons.js';

const pct = (v) => `${Math.round(v * 100)}%`;
export const day = (key) => { const [y, m, d] = key.split('-').map(Number); return new Date(y, m - 1, d).toLocaleDateString({ en: 'en-GB', nl: 'nl-NL', de: 'de-DE' }[language()], { day: 'numeric', month: 'short' }); };

/** A sum on one line, with its answer: 12 + 5 = 17, 3:30 + 30 min = 4:00, or what a picture asked. */
export function factText({ op, a, b }) {
  if (op === 't') { const delta = b >= 60 ? t(b === 60 ? 'clockHour' : 'clockHours', { n: b / 60 }) : t('clockMin', { n: b }); return b ? `${formatTime(a)} + ${delta} = ${formatTime(addMinutes(a, b))}` : formatTime(a); }
  const answer = answerOf(op, a, b), x = t('facts')[op]; return x ? pickText(x, b).replace(/\{(\w+)\}/g, (_, k) => ({ a, b, answer })[k]) : `${a} ${sign(op)} ${b} = ${answer}`;
}
/** Up to three tips, the most useful first. */
export function tips(history, learner) {
  const out = [], o = history.overview(), rows = learner.report().filter((r) => r.solid + r.growing + r.slow + r.shaky >= 4), all = history.memory(RETURN_AFTER.slice(1));
  if (o.idle >= 4) out.push(t('tips').idle.replace('{n}', o.idle));
  const top = history.patterns().find((p) => p.n >= 2 && p.id !== 'other'); if (top) out.push(t('tips')[top.id]);
  const recent = rows.map((r) => { const p = history.trend(r.id, 3).points, n = p.reduce((x, q) => x + q.n, 0); return { id: r.id, n, right: n ? p.reduce((x, q) => x + (q.right * q.n) / 100, 0) / n : 1, slow: n ? p.reduce((x, q) => x + q.slow, 0) / n : 0 }; }).filter((r) => r.n >= 5), hard = recent.filter((r) => r.right < 0.75).sort((x, y) => x.right - y.right)[0], slow = recent.filter((r) => r.slow >= 0.25 && r !== hard).sort((x, y) => y.slow - x.slow)[0];
  if (hard) out.push(t('tips').skill.replace('{skill}', lessonName(hard.id)).replace('{p}', Math.round(hard.right * 100)));
  if (slow) out.push(t('tips').slow.replace('{skill}', lessonName(slow.id)).replace('{p}', Math.round(slow.slow * 100)));
  const kept = all.reduce((x, m) => x + m.kept, 0), asked = all.reduce((x, m) => x + m.asked, 0); if (asked >= 5 && kept / asked < 0.7) out.push(t('tips').memory);
  return (out.length ? out : [t('tips').good]).slice(0, 3);
}

/** One line over time. Points are focusable, so the values can be read with a finger, a mouse or the keyboard. */
function line(points, get, { top, unit, color, weekly }) {
  const W = 560, H = 170, L = 44, R = 46, T = 16, B = 30, x = (i) => (points.length < 2 ? (L + W - R) / 2 : L + (i / (points.length - 1)) * (W - L - R)), y = (v) => T + (1 - v / top) * (H - T - B);
  const have = points.map((p, i) => ({ p, i, v: get(p) })).filter((q) => q.v !== null), end = have.at(-1), ticks = [0, top / 2, top];
  const label = (p) => (weekly ? t('weekOf', { d: day(p.from) }) : day(p.from));
  return `<div class="plot"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${have.map((q) => `${label(q.p)}: ${Math.round(q.v * 10) / 10}${unit}`).join(', ')}">
    ${ticks.map((v) => `<line class="grid" x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}"/><text x="${L - 8}" y="${y(v) + 5}" text-anchor="end">${v}${unit}</text>`).join('')}
    ${[0, points.length - 1].filter((i, k, a) => a.indexOf(i) === k).map((i) => `<text x="${x(i)}" y="${H - 6}" text-anchor="${points.length < 2 ? 'middle' : i ? 'end' : 'start'}">${day(points[i].from)}</text>`).join('')}
    <polyline points="${have.map((q) => `${x(q.i)},${y(q.v)}`).join(' ')}" fill="none" stroke="${color}" stroke-width="2.500" stroke-linejoin="round" stroke-linecap="round"/>
    ${have.map((q) => `<circle cx="${x(q.i)}" cy="${y(q.v)}" r="5.500" fill="${color}"/>`).join('')}
    ${end ? `<text class="end" x="${x(end.i) + 11}" y="${y(end.v) + 5}">${Math.round(end.v)}${unit}</text>` : ''}</svg>
    ${have.map((q) => `<button style="left:${(x(q.i) / W) * 100}%;top:${(y(q.v) / H) * 100}%" aria-label="${label(q.p)}"><span>${label(q.p)}<b>${Math.round(q.v * 10) / 10}${unit === '%' ? '%' : ` ${t('seconds')}`}</b>${q.p.n} ${t('sums').toLowerCase()}</span></button>`).join('')}</div>`;
}
export function trendHtml(history, skill) {
  const { weekly, points } = history.trend(skill || null); if (!points.length) return '';
  const slow = Math.max(4, ...points.map((p) => p.sec ?? 0)), top = [4, 6, 10, 20, 30, 40, 60].find((v) => v >= slow) ?? 60;
  return `<h4>${t('tAcc')}</h4>${line(points, (p) => p.right, { top: 100, unit: '%', color: '#1f93b2', weekly })}<h4>${t('tSpeed')}</h4>${line(points, (p) => p.sec, { top, unit: '', color: '#d9531e', weekly })}
    <p class="note">${t(points.length < 2 ? 'tOne' : weekly ? 'perWeek' : 'perDay')}</p>
    <details><summary>${t('asTable')}</summary><table><tr><th>${t('date')}</th><th>${t('sums')}</th><th>${t('oRight')}</th><th>${t('tSpeed')}</th><th>${t('slow')}</th></tr>${points.map((p) => `<tr><td>${day(p.from)}</td><td>${p.n}</td><td>${Math.round(p.right)}%</td><td>${p.sec === null ? '–' : p.sec.toFixed(1)}</td><td>${p.slow}</td></tr>`).join('')}</table></details>`;
}

export function reportHtml({ history, learner, done }) {
  const o = history.overview(), at = Math.min(done, LESSONS.length - 1), due = learner.due().length;
  if (!o.solved && !learner.report().some((r) => r.solid + r.growing + r.slow + r.shaky)) return `<p>${t('noData')}</p>`;
  const tile = (label, value, note = '') => `<div><span>${label}</span><b>${value}</b>${note ? `<small>${note}</small>` : ''}</div>`, group = (title, html) => `<section><h3>${title}</h3>${html}</section>`;
  const miss = history.mistakes(), why = history.patterns(), most = Math.max(1, ...why.map((w) => w.n)), memory = history.memory(RETURN_AFTER.slice(1));
  const rows = learner.report().filter((r) => r.solid + r.growing + r.slow + r.shaky), slow = history.slowest();
  const fact = factText;
  const showGiven = (m) => (m.op === 't' ? m.given.map(formatTime) : ASKS[m.op]?.which ? m.given.map((n) => (ASKS[m.op].words ? t(ASKS[m.op].words)[n] : 'ABC'[n])) : m.given).join(', ');
  return `<p class="now">${t('now')}: <b>${t('lands', {}, Math.floor(at / PER_ISLAND))}, ${t('stops', {}, at)}</b> (${lessonName(LESSONS[at].skill)})</p>
    <div class="tiles">${tile(t('oDays'), o.days, t('oWeek', { n: o.week }))}${tile(t('oMinutes'), o.minutes)}${tile(t('oSolved'), o.solved)}${tile(t('oRight'), o.right === null ? '–' : pct(o.right), o.slow ? t('oSlow', { p: Math.max(1, Math.round(o.slow * 100)) }) : '')}</div>${history.data.friends ? `<p class="note">${t('pFriends', { n: history.data.friends })}</p>` : ''}
    ${group(t('tTips'), `<ul class="tips">${tips(history, learner).map((x) => `<li>${x}</li>`).join('')}</ul>`)}
    ${o.solved ? group(t('tTrend'), `<select id="skill" aria-label="${t('tSkills')}"><option value="">${t('all')}</option>${history.skills().map((s) => `<option value="${s}">${lessonName(s)}</option>`).join('')}</select><div class="trend">${trendHtml(history, '')}</div>`) : ''}
    ${group(t('tMiss'), miss.length ? `<ul class="misses">${miss.map((m) => `<li><b>${fact(m)}</b><span>${t('missed', { n: m.n })}, ${t('answered', { list: showGiven(m) })}</span></li>`).join('')}</ul>
      <h4>${t('tWhy')}</h4><ul class="bars">${why.map((w) => `<li><span>${t('why')[w.id]}</span><i><u style="width:${(w.n / most) * 100}%"></u></i><b>${w.n}</b></li>`).join('')}</ul>` : `<p>${t('missNone')}</p>`)}
    ${group(t('tSlow'), `<p class="note">${t('slowSub')}</p>${slow.length ? `<ul class="misses">${slow.map((m) => `<li><b>${fact(m)}</b><span>${t('slowTook', { n: m.sec })}</span></li>`).join('')}</ul>` : `<p>${t('slowNone')}</p>`}`)}
    ${history.data.rests.length ? group(t('tRests'), `<p class="note">${t('restSub')}</p><ul class="misses">${history.data.rests.slice(-5).reverse().map((r) => `<li><b>${day(r.day)}, ${t('afterMin', { n: r.min })}</b><span>${r.why.map((w) => t('restWhy')[w]).join(', ')}${r.why.length ? '. ' : ''}${t(r.took ? 'restYes' : 'restNo')}</span></li>`).join('')}</ul>`) : ''}
    ${group(t('tMemory'), `<p class="note">${t('memSub')}</p><ul class="bars">${memory.map((m) => `<li><span>${m.days === 1 ? t('after1') : t('afterDays', { n: m.days })}</span><i>${m.asked ? `<u style="width:${(m.kept / m.asked) * 100}%"></u>` : ''}</i><b>${m.asked ? t('memOf', { a: m.kept, b: m.asked }) : t('memNone')}</b></li>`).join('')}</ul><p>${due ? t('dueNow', { n: due }) : t('due0')}</p>`)}
    ${group(t('tSkills'), `<ul class="report">${rows.map((r) => { const left = r.total - r.solid - r.growing - r.slow - r.shaky; return `<li><h4>${lessonName(r.id)}</h4><div class="bar" aria-hidden="true">${[['solid', r.solid], ['growing', r.growing], ['slow', r.slow], ['shaky', r.shaky]].filter(([, v]) => v).map(([k, v]) => `<i class="${k}" style="width:${(v / r.total) * 100}%"></i>`).join('')}</div><p>${[['solid', r.solid], ['growing', r.growing], ['slow', r.slow], ['shaky', r.shaky], ['left', left]].filter(([, v]) => v).map(([k, v]) => `<span class="${k}">${v} ${t(k)}</span>`).join('')}</p></li>`; }).join('')}</ul><p class="note">${t('pHow')}</p>`)}`;
}

// A worksheet on paper with the sums that are hardest for this child now, and the answers on a page of their own.
import { addMinutes, clockSvg, formatTime } from './clock.js';
import { SKILLS, SOLID, key } from './learn.js';
import { sign, t } from './lang.js';
import { ASKS, TALES, answerOf, money, pictured } from './measures.js';
import { HIGH, WIDE, draw } from './pictures.js';

export const PAPER = 20;
const BASIC = { s: '+', n: '-', y: 'x' }, fill = (text, q) => text.replace(/\{(\w+)\}/g, (_, k) => q[k]);

/** The hardest sums first: most often wrong, then slow, then not remembered. The rest of the sheet is filled with sums of the same kind that are about as hard. */
export function paperSums(history, learner, most = PAPER) {
  const { misses, slows } = history.data, f = learner.data.facts, of = new Map(SKILLS.flatMap((s) => s.facts.map(([a, b]) => [key(s.op, a, b), { s, a, b }])));
  const score = (k) => (misses[k]?.n ?? 0) * 3 * (f[k]?.box >= SOLID ? 0.2 : 1) + (slows[k]?.n ?? 0) * 2 + (f[k]?.box === 0 ? 2 : 0);
  const sum = (k) => { const { s, a, b } = of.get(k); return { key: k, op: s.op, a, b, skill: s.id }; };
  const hard = [...new Set([...Object.keys(misses), ...Object.keys(slows), ...Object.keys(f)])].filter((k) => of.has(k) && score(k) >= 1).sort((x, y) => score(y) - score(x)).slice(0, most);
  const from = hard.length ? hard : Object.keys(f).filter((k) => of.has(k)).slice(-4), used = new Set(hard), more = [];
  // First sums of the same kinds; when those run out (a table has only ten), sums of the other kinds the child has played.
  const fill = (keys) => { for (let round = 0; keys.length && round < most && hard.length + more.length < most; round++) for (const k of keys) {
    const { s, a, b } = of.get(k), h = s.hard(a, b), next = s.facts.map(([x, y]) => ({ k: key(s.op, x, y), d: Math.abs(s.hard(x, y) - h) })).filter((x) => !used.has(x.k)).sort((x, y) => x.d - y.d)[0];
    if (next && hard.length + more.length < most) { used.add(next.k); more.push(next.k); }
  } };
  fill(from); fill(Object.keys(f).filter((k) => of.has(k) && !used.has(k)));
  return { hard: hard.map(sum), more: more.map(sum) };
}

const later = (b) => (b >= 60 ? t(b === 60 ? 'clockHour' : 'clockHours', { n: b / 60 }) : t('clockMin', { n: b }));
function picture(q) {
  const big = document.createElement('canvas'), c = document.createElement('canvas'); draw(big, q, {}); c.width = WIDE * 0.6; c.height = HIGH * 0.6; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(big, 0, 0, c.width, c.height); return `<img alt="" src="${c.toDataURL('image/png')}">`;
}
function ask(q) {
  const { op, a, b } = q, line = '<u></u>', kind = ASKS[op];
  if (op === 't') return `<div class="pic">${clockSvg(a)}</div><p>${b ? t('paperLater', { delta: later(b) }) : t('paperTime')} ${line}</p>`;
  if (kind?.build) return `<p>${fill(t('paperAsk')[op], q)}</p>${op === 'l' ? '<div class="room"></div>' : `<p>${line.repeat(3)}</p>`}`;
  if (pictured(op)) { const x = t('asks')[op === 'r' && b ? 'rb' : op], unit = kind.which || kind.kind === 'money' ? '' : kind.kind === 'weight' ? ' kg' : ' cm'; return `<div class="pic">${picture(q)}</div><p>${fill(Array.isArray(x) ? x[b] : x, q)} ${line}${unit}</p>`; }
  if (kind) return `<p>${fill(t('tales')[BASIC[op]][(a * 3 + b) % TALES], q)}</p><p>${line}</p>`;
  return `<p class="plain">${a} ${sign(op)} ${b} = ${line}</p>`;
}
function answer({ op, a, b }) {
  const n = answerOf(op, a, b), kind = ASKS[op]; if (op === 't') return formatTime(addMinutes(a, b)); if (kind?.which) return 'ABC'[n];
  if (op === 'p' || op === 'b') return `${money(a).join(' + ')} = ${a}`; if (op === 'l') return `${a} cm`; return kind && !kind.base ? n : `${a} ${sign(kind?.base ?? op)} ${b} = ${n}`;
}
const STYLE = `#paper, .leaf { color: #222; background: #fff; font: 15px/1.4 Nunito, system-ui, sans-serif; } .leaf { max-width: 190mm; margin: 0 auto; } .leaf h1 { margin: 0 0 4mm; font-size: 24px; } .leaf .head { display: flex; gap: 10mm; margin: 0 0 6mm; } .leaf .head span { flex: 1; border-bottom: 1px solid #888; padding-bottom: 1mm; }
.leaf ol { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: 1fr 1fr; gap: 5mm 8mm; } .leaf li { position: relative; padding: 1mm 0 2mm 9mm; break-inside: avoid; min-height: 12mm; } .leaf li.wide { grid-column: 1 / -1; } .leaf li > b { position: absolute; left: 0; top: 1.500mm; color: #777; } .leaf p { margin: 0 0 1mm; } .leaf .plain { font-size: 22px; font-weight: 700; }
.leaf u { display: inline-block; min-width: 22mm; height: 6mm; margin-right: 3mm; border-bottom: 1.500px solid #444; } .leaf .pic img { display: block; width: 100%; max-width: 62mm; } .leaf .pic svg { display: block; width: 42mm; height: 42mm; } .leaf .room { height: 12mm; } .leaf .leaf-key { break-before: page; page-break-before: always; padding-top: 6mm; } .leaf .leaf-key ol { grid-template-columns: repeat(3, 1fr); gap: 1mm 6mm; } .leaf .leaf-key li { min-height: 0; }
@page { margin: 14mm; }`;
/** The sheet itself, as a piece of a page. The names have been made safe already. */
export function paper(sums, { name, dragon }) {
  // Plain sums first, then whatever needs a picture or a story, so the page fills up without holes.
  const order = [...sums].sort((x, y) => weight(x) - weight(y));
  return `<style>${STYLE}</style><div class="leaf"><h1>${t('paperTitle', { name: dragon })}</h1><p class="head"><span>${t('paperName')}: ${name}</span><span>${t('paperDate')}:</span></p>
    <ol>${order.map((q, i) => `<li${q.op === 'l' ? ' class="wide"' : ''}><b>${i + 1}</b>${ask(q)}</li>`).join('')}</ol><div class="leaf-key"><h1>${t('paperAnswers')}</h1><ol>${order.map((q, i) => `<li><b>${i + 1}</b>${answer(q)}</li>`).join('')}</ol></div></div>`;
}
const weight = ({ op }) => (op === 'l' ? 1 : !ASKS[op] && op !== 't' ? 0 : ASKS[op]?.kind === 'story' ? 2 : ASKS[op]?.build ? 3 : 4);

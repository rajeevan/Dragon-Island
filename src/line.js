// The number line helper for plus and minus: the child moves the dragon along the line, and every jump is drawn.
import { clamp } from './util.js';

/** The jumps from `a` after moving `moved` of `b`: tens first, and a small number stops at the ten in between. */
export function jumps(op, a, b, moved) {
  const s = op === '+' ? 1 : -1, out = []; let at = a, left = moved; const go = (n) => { out.push([at, at + s * n]); at += s * n; left -= n; };
  if (b >= 10) while (left >= 10) go(10); else { const ten = s > 0 ? (10 - a % 10) % 10 : a % 10; if (ten && ten < b && left >= ten) go(ten); }
  if (left) go(left); return out;
}
/** The piece of the line that is shown, and the step between its numbers: all up to 20 in fives, and beyond that a part of it in tens. */
export function range(op, a, b) {
  const end = op === '+' ? a + b : a - b, lo = Math.min(a, end), hi = Math.max(a, end); if (hi <= 20) return [0, 20, 5];
  return [Math.max(0, Math.floor(lo / 10) * 10 - (lo % 10 < 3 ? 10 : 0)), Math.ceil(hi / 10) * 10 + (hi % 10 > 7 || hi % 10 === 0 ? 10 : 0), 10];
}

export class NumberLine {
  /** `moved(left)` is called with how much is still to go. With `shown` the dragon carries the number it stands on; without it, the child reads that from the marks. */
  constructor(svg, { op, a, b }, shown, moved) {
    Object.assign(this, { svg, shown, op, a, b, moved, s: op === '+' ? 1 : -1, pos: 0 }); let on = false;
    const at = (e) => { const r = svg.getBoundingClientRect(), [lo, hi] = range(op, a, b); this.to((Math.round(lo + ((e.clientX - r.left - 24) / (r.width - 48)) * (hi - lo)) - a) * this.s); };
    svg.onpointerdown = (e) => { on = true; svg.setPointerCapture(e.pointerId); at(e); }; svg.onpointermove = (e) => { if (on) at(e); }; svg.onpointerup = svg.onpointercancel = () => { on = false; };
    svg.onkeydown = (e) => { const d = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key]; if (d) { e.preventDefault(); this.to(this.pos + d * this.s); } };
    this.size = new ResizeObserver(() => { if (svg.isConnected) this.draw(); else this.size.disconnect(); }); this.size.observe(svg); this.draw(); moved(b, 0);
  }
  to(n) { const was = this.pos; this.pos = clamp(n, 0, this.b); if (this.pos === was) return; this.draw(); this.moved(this.b - this.pos, this.pos); }
  draw() {
    const { svg, op, a, b, s, pos, shown } = this, W = svg.clientWidth, H = svg.clientHeight; if (!W) return; const [lo, hi, every] = range(op, a, b), x = (n) => 24 + ((n - lo) / (hi - lo)) * (W - 48), Y = H - 58, at = a + s * pos, X = x(at), unit = x(1) - x(0), top = Y - 26;
    let h = `<line x1="10" x2="${W - 10}" y1="${Y}" y2="${Y}" stroke="#5a3418" stroke-width="5" stroke-linecap="round"/>`;
    for (let n = lo; n <= hi; n++) {
      const big = n % every === 0, mid = n % 5 === 0, r = big ? 13 : mid ? 9 : 5; if (!mid && shown && unit < 4) continue;
      h += `<line x1="${x(n)}" x2="${x(n)}" y1="${Y - r}" y2="${Y + r}" stroke="${big ? '#5a3418' : '#cda766'}" stroke-width="${big ? 4 : mid ? 3 : unit < 4 ? 1 : 1.6}" stroke-linecap="round"/>`;
      if (big && (!shown || Math.abs(x(n) - X) > 36)) h += `<text x="${x(n)}" y="${Y + 37}" font-size="19" fill="#5a3418">${n}</text>`;
    }
    for (const [p, q] of jumps(op, a, b, pos)) { const n = Math.abs(q - p), ten = n === 10, c = ten ? '#e0501c' : '#1f86a3', m = (x(p) + x(q)) / 2, up = Math.min(top, ten ? 66 : 44) * 0.96; h += `<path d="M${x(p)} ${Y - 6}Q${m} ${Y - 6 - up} ${x(q)} ${Y - 6}" fill="none" stroke="${c}" stroke-width="4.5" stroke-linecap="round"/><text x="${m}" y="${Y - 13 - up / 2}" font-size="${ten && unit * 10 < 34 ? 13 : 17}" fill="${c}">${s > 0 ? '+' : '−'}${n}</text>`; }
    h += `<circle cx="${x(a)}" cy="${Y}" r="7" fill="#63b52f" stroke="#fff" stroke-width="3"/>${shown ? '' : `<path d="M${X} 34V${Y}" stroke="#f0602a" stroke-width="3"/><circle cx="${X}" cy="${Y}" r="4" fill="#f0602a"/>`}<g transform="translate(${X} ${shown ? Y : 22}) scale(${shown ? 1 : 0.85})"><path d="M-9-15l-5-10 10 5zM9-15l5-10-10 5z" fill="#ffd15a"/><circle r="18" fill="#f0602a" stroke="#fff" stroke-width="3"/><ellipse cy="7" rx="11" ry="7" fill="#f98b4c"/><circle cx="-6" cy="-4" r="4.6" fill="#fff"/><circle cx="6" cy="-4" r="4.6" fill="#fff"/><circle cx="-5" cy="-4" r="2.3" fill="#3a2115"/><circle cx="7" cy="-4" r="2.3" fill="#3a2115"/></g>`;
    if (shown) h += `<g transform="translate(${clamp(X, 26, W - 26)} ${Y + 44})"><rect x="-22" y="-13" width="44" height="26" rx="10" fill="#5a3418"/><text y="6.500" font-size="19" fill="#fff">${at}</text></g>`;
    svg.innerHTML = h; for (const [k, v] of [['min', lo], ['max', hi], ['now', at]]) svg.setAttribute(`aria-value${k}`, v); if (!shown) svg.removeAttribute('aria-valuenow');
  }
}

// Two small games for the end of a session, just before the dragon goes to sleep. Nothing to earn and no way to lose.
// They are drawn flat on their own canvas, over the island.
import { COLORS } from './dragon.js';
import { clamp, damp, lerp, smooth } from './util.js';

export const MINIS = ['moles', 'water'];
const TAU = Math.PI * 2, LONGEST = 60, INK = '#3a2115';

export class Mini {
  /** `sound` gets 'good', 'pop' or 'splash' and how many are done. `done` is called once. */
  constructor(canvas, kind, { color = 'ember', sound = () => {}, done = () => {}, random = Math.random } = {}) {
    Object.assign(this, { canvas, kind, sound, done, random, colors: COLORS[color] ?? COLORS.ember, t: 0, got: 0, bits: [], happy: 0, end: null, aim: null, water: 0, angle: 0 });
    this.c = canvas.getContext('2d'); this.all = kind === 'moles' ? 12 : 8; this.wait = 0.8; this.resize();
    const at = (e) => { const r = canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    canvas.onpointerdown = (e) => { canvas.setPointerCapture?.(e.pointerId); const p = at(e); if (kind === 'moles') this.tap(...p); else this.aim = p; };
    canvas.onpointermove = (e) => { if (this.aim) this.aim = at(e); };
    canvas.onpointerup = canvas.onpointercancel = () => { this.aim = null; };
  }
  resize() {
    const w = (this.w = innerWidth), h = (this.h = innerHeight), k = Math.min(devicePixelRatio || 1, 2); this.canvas.width = w * k; this.canvas.height = h * k; this.c.setTransform(k, 0, 0, k, 0, 0); this.sky = Math.min(h * 0.42, 330);
    const wide = w > h, old = this.spots ?? [];
    if (this.kind === 'moles') { const cols = wide ? 5 : 3, rows = wide ? 2 : 4, top = this.sky + (wide ? 20 : 30), dy = (h - top - (wide ? 6 : 140)) / rows, W = wide ? w - 130 : w, dx = Math.min(W, dy * 2.2 * cols) / cols; this.r = Math.min(dx * 0.36, dy * 0.42); this.spots = Array.from({ length: cols * rows }, (_, i) => ({ up: 0, x: W / 2 + ((i % cols) - (cols - 1) / 2) * dx + (Math.floor(i / cols) % 2 ? 1 : -1) * dx * 0.06, y: top + (Math.floor(i / cols) + 0.72) * dy })); }
    else { const top = this.sky + 24, room = h - top - (wide ? 120 : 210), dx = Math.min(w, 900) / (wide ? 8 : 3); this.r = clamp(Math.min(dx * 0.34, h * 0.09), 24, 46);
      this.spots = Array.from({ length: 8 }, (_, i) => { const row = wide ? i % 2 : Math.floor(i / 3), col = wide ? i - 3.5 : (i % 3) - (row === 2 ? 0.5 : 1); return { heat: old[i]?.heat ?? 1, bloom: old[i]?.bloom ?? 0, x: w / 2 + col * dx * 0.95, y: top + this.r + (room * (row + 0.35)) / (wide ? 2 : 3) }; }); }
  }
  tap(x, y) {
    const m = this.spots.filter((s) => s.on && !s.bed && Math.abs(x - s.x) < this.r * 1.25 && y > s.y - this.r * 2.2 && y < s.y + this.r * 0.7).sort((a, b) => Math.abs(a.x - x) - Math.abs(b.x - x))[0]; if (!m) return;
    m.bed = 0.001; this.#good(m.x, m.y - this.r);
  }
  #good(x, y) { this.got++; this.happy = 1; this.sound('good', this.got); for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU; this.bits.push({ x, y, vx: Math.cos(a) * 130, vy: Math.sin(a) * 130 - 40, life: 0.8, color: ['#ffe08a', '#fff', '#ffc2cf'][i % 3], r: 5, star: true }); } }
  finish() { if (this.end === null) this.end = this.t; }
  update(dt) {
    this.t += dt; const { random } = this; this.happy = Math.max(0, this.happy - dt * 1.6);
    if (this.kind === 'moles') this.#moles(dt, random); else this.#water(dt, random);
    for (const b of this.bits) { b.life -= dt; b.x += b.vx * dt; b.y += b.vy * dt; b.vy += (b.star ? 160 : b.steam ? -30 : 0) * dt; } this.bits = this.bits.filter((b) => b.life > 0);
    if (this.end === null && (this.got >= this.all || this.t > LONGEST)) this.finish();
    if (this.end !== null && this.t - this.end > 1.5 && this.done) { const { done } = this; this.done = null; done(); }
  }
  #moles(dt, random) {
    const up = this.spots.filter((s) => s.on); this.wait -= dt;
    if (this.end === null && this.wait <= 0 && this.got + up.filter((s) => !s.bed).length < this.all && up.length < (this.got > 3 ? 3 : 2)) { const free = this.spots.filter((s) => !s.on && s !== this.last), s = (this.last = free[Math.floor(random() * free.length)]); Object.assign(s, { on: true, bed: 0, left: lerp(2.8, 1.9, this.got / this.all), look: random() * 2 - 1 }); this.wait = lerp(0.9, 0.45, this.got / this.all); this.sound('pop', this.got); }
    for (const s of up) { if (s.bed) s.bed += dt; else if (this.end === null) s.left -= dt; const want = s.bed > 0.9 || (!s.bed && (s.left < 0 || this.end !== null)) ? 0 : 1; s.up = damp(s.up, want, 9, dt); if (!want && s.up < 0.03) { s.on = false; s.bed = 0; } }
  }
  get muzzle() { const s = this.w > this.h ? 0.75 : 1; return [this.w / 2 + Math.sin(this.angle) * 88 * s, this.h - 46 * s - Math.cos(this.angle) * 88 * s]; }
  #water(dt, random) {
    if (this.aim && this.end === null) {
      const [x, y] = this.aim, T = 0.55, G = 900; this.angle = damp(this.angle, clamp(Math.atan2(x - this.w / 2, this.h - y) * 0.9, -1, 1), 12, dt); this.water += dt * 45; const [mx, my] = this.muzzle; if ((this.gush = (this.gush ?? 0) - dt) <= 0) { this.gush = 0.22; this.sound('splash', this.got); }
      for (; this.water >= 1; this.water--) { const X = x + (random() - 0.5) * 22, Y = y + (random() - 0.5) * 16; (this.drops ??= []).push({ x: mx, y: my, vx: (X - mx) / T, vy: (Y - my) / T - (G * T) / 2, left: T, g: G }); }
    }
    for (const d of this.drops ?? []) { d.left -= dt; d.x += d.vx * dt; d.y += d.vy * dt; d.vy += d.g * dt; if (d.left <= 0) this.#splash(d); }
    this.drops = (this.drops ?? []).filter((d) => d.left > 0); for (const s of this.spots) if (s.heat <= 0) s.bloom = Math.min(1, s.bloom + dt * 1.6);
  }
  #splash(d) {
    this.bits.push({ x: d.x, y: d.y, vx: (d.vx > 0 ? 1 : -1) * 40, vy: -50, life: 0.25, color: '#bfeaff', r: 4 }); const s = this.spots.find((f) => f.heat > 0 && Math.hypot(f.x - d.x, (f.y - this.r * 0.4 - d.y) * 0.8) < this.r * 1.25); if (!s) return; s.heat -= 0.034;
    if (s.heat <= 0) { s.heat = 0; for (let i = 0; i < 6; i++) this.bits.push({ x: s.x + (i - 2.5) * 9, y: s.y - 10, vx: (i - 2.5) * 8, vy: -40 - i * 6, life: 1.1, color: 'rgba(255,255,255,.55)', r: 13, steam: true }); this.#good(s.x, s.y - this.r * 0.6); }
  }

  // ---- Drawing
  #ball(x, y, rx, ry, color, turn = 0) { const c = this.c; c.fillStyle = color; c.beginPath(); c.ellipse(x, y, Math.max(0, rx), Math.max(0, ry), turn, 0, TAU); c.fill(); }
  #shape(color, points) { const c = this.c; c.fillStyle = color; c.beginPath(); points.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath(); c.fill(); }
  #arc(x, y, r, from, to, width, color = INK) { const c = this.c; c.strokeStyle = color; c.lineWidth = width; c.lineCap = 'round'; c.beginPath(); c.arc(x, y, r, from, to); c.stroke(); }
  draw() {
    const { c, w, h, t, sky } = this, g = c.createLinearGradient(0, 0, 0, sky); g.addColorStop(0, '#2b3a86'); g.addColorStop(0.55, '#8b5fb0'); g.addColorStop(1, '#ffb27a'); c.fillStyle = g; c.fillRect(0, 0, w, sky + 2);
    for (let i = 0; i < 26; i++) this.#ball((i * 0.618 % 1) * w, (i * 0.37 % 1) * sky * 0.6, 1.4 + (i % 3) * 0.5, 1.4 + (i % 3) * 0.5, `rgba(255,255,255,${0.45 + 0.35 * Math.sin(t * 1.5 + i)})`);
    this.#ball(w * 0.12 + 14, sky * 0.42, 24, 24, '#fff4d8'); this.#ball(w * 0.12 + 24, sky * 0.42 - 7, 21, 21, '#4d4a97');
    this.#ball(w * 0.24, sky + 34, w * 0.42, 78, '#3d7d4c'); this.#ball(w * 0.86, sky + 40, w * 0.46, 104, '#33704a');
    const f = c.createLinearGradient(0, sky, 0, h); f.addColorStop(0, '#5a9d45'); f.addColorStop(1, '#2f6b33'); c.fillStyle = f; c.beginPath(); c.moveTo(0, sky + 14); c.quadraticCurveTo(w / 2, sky - 14, w, sky + 14); c.lineTo(w, h); c.lineTo(0, h); c.fill();
    for (let i = 0; i < 34; i++) { const x = (i * 0.754 % 1) * w, y = sky + 26 + (i * 0.569 % 1) * (h - sky - 30); this.#shape('#7cc05a', [[x - 6, y], [x - 9, y - 11], [x - 1, y - 3], [x + 1, y - 14], [x + 4, y - 3], [x + 10, y - 9], [x + 7, y]]); }
    if (this.kind === 'moles') for (const s of this.spots) this.#mole(s); else { for (const s of this.spots) this.#fire(s); this.#cannon(); }
    this.#dragon(w > h ? w - 62 : 62, h - (w > h ? 6 : 16), w > h ? 0.62 : 0.82);
    for (const b of this.bits) { c.globalAlpha = clamp(b.life * 2, 0, 1); const r = b.steam ? b.r * (2 - b.life) : b.r; this.#ball(b.x, b.y, r, r, b.color); } c.globalAlpha = 1;
    for (let i = 0; i < this.all; i++) { const x = w / 2 + (i - (this.all - 1) / 2) * 24, y = this.top ?? 118; this.#ball(x, y, 9.5, 9.5, 'rgba(30,24,70,.55)'); if (i < this.got) this.#ball(x, y, 7.5, 7.5, '#ffd54a'); }
  }
  #mole(s) {
    const { c, r } = this, t = this.t; this.#ball(s.x, s.y, r * 1.18, r * 0.46, '#8a5a34'); this.#ball(s.x, s.y + 2, r, r * 0.35, '#3b2114');
    if (s.on) {
      const y = s.y + r * 0.25 - s.up * r * 1.55, k = r / 50, bed = s.bed > 0; c.save(); c.beginPath(); c.rect(s.x - r * 2, s.y - r * 5, r * 4, r * 5); c.ellipse(s.x, s.y, r, r * 0.35, 0, 0, Math.PI); c.clip(); c.translate(s.x, y); c.scale(k, k); if (bed) c.rotate(Math.sin(t * 3) * 0.06);
      this.#ball(0, 34, 40, 62, '#6f5a78'); this.#ball(-3, 30, 36, 57, '#8d7698'); this.#ball(0, 52, 24, 34, '#e9d6df'); this.#ball(-37, 40, 11, 15, '#f3a7a0', 0.4); this.#ball(37, 40, 11, 15, '#f3a7a0', -0.4);
      if (bed) { this.#arc(-15, -4, 7, 0.15, Math.PI - 0.15, 3.5); this.#arc(15, -4, 7, 0.15, Math.PI - 0.15, 3.5); } else for (const q of [-15, 15]) { this.#ball(q, -4, 8.5, 9.5, '#fff'); this.#ball(q + s.look * 3, -3, 5.5, 6.5, INK); this.#ball(q + s.look * 3 + 2, -6, 2, 2, '#fff'); }
      this.#ball(-24, 11, 7, 5, '#f6a9b4'); this.#ball(24, 11, 7, 5, '#f6a9b4'); this.#ball(0, 9, 10, 7.5, '#ff7f93'); this.#ball(-3, 7, 3, 2, '#ffd0d8'); this.#arc(0, 17, 7, 0.3, Math.PI - 0.3, 3);
      if (bed) { this.#shape('#f0602a', [[-29, -16], [-8, -58], [38, -36], [27, -14]]); this.#shape('#ffd54a', [[-21, -31], [-14, -45], [30, -31], [28, -22]]); this.#ball(-1, -17, 31, 8, '#fff4d8'); this.#ball(39, -34, 9, 9, '#fff4d8'); }
      c.restore(); if (bed) { c.fillStyle = '#fff'; c.font = `${r * 0.5}px "Lilita One", sans-serif`; c.fillText('Z', s.x + r * 0.7, y - r * 0.7 - s.bed * 26); c.font = `${r * 0.32}px "Lilita One", sans-serif`; c.fillText('z', s.x + r * 1.05, y - r * 1.1 - s.bed * 36); }
    }
    this.#ball(s.x - r * 0.75, s.y + r * 0.3, r * 0.2, r * 0.12, '#a8713f'); this.#ball(s.x + r * 0.55, s.y + r * 0.36, r * 0.24, r * 0.12, '#a8713f');
  }
  #fire(s) {
    const { c, r, t } = this, { x, y } = s; this.#ball(x, y + r * 0.18, r * 1.1, r * 0.34, s.heat > 0 ? 'rgba(255,190,80,.45)' : 'rgba(30,60,40,.4)');
    if (s.heat > 0) { const k = 0.45 + 0.55 * s.heat, tip = Math.sin(t * 9 + x) * 6; for (const [q, color] of [[1, '#e8452a'], [0.72, '#ff9a2e'], [0.42, '#ffe26a']]) { const a = r * 0.72 * q * k, H = r * 1.9 * q * k; c.fillStyle = color; c.beginPath(); c.moveTo(x + tip * q, y - H); c.bezierCurveTo(x + a * 0.5, y - H * 0.6, x + a * 1.5, y - H * 0.35, x + a, y); c.quadraticCurveTo(x, y + a * 0.5, x - a, y); c.bezierCurveTo(x - a * 1.5, y - H * 0.35, x - a * 0.3, y - H * 0.5, x + tip * q, y - H); c.fill(); } }
    c.lineCap = 'round'; for (const [d, color] of [[1, '#7d4a28'], [-1, '#99603a']]) { c.strokeStyle = color; c.lineWidth = r * 0.24; c.beginPath(); c.moveTo(x - r * 0.7, y + d * r * 0.16); c.lineTo(x + r * 0.7, y - d * r * 0.16); c.stroke(); }
    if (s.bloom > 0) { const k = smooth(0, 1, s.bloom) * r * 0.42, Y = y - r * 0.9 * smooth(0, 0.7, s.bloom); c.strokeStyle = '#8fd45e'; c.lineWidth = 5; c.beginPath(); c.moveTo(x, y - 2); c.lineTo(x, Y); c.stroke(); for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU + t * 0.3; this.#ball(x + Math.cos(a) * k * 0.8, Y + Math.sin(a) * k * 0.8, k * 0.55, k * 0.55, x % 2 > 1 ? '#ff9ec4' : '#fff'); } this.#ball(x, Y, k * 0.5, k * 0.5, '#ffd54a'); }
  }
  #cannon() {
    const { c, w, h, colors: q } = this, k = w > h ? 0.75 : 1; for (const d of this.drops ?? []) this.#ball(d.x, d.y, 6, 6, '#7fd3f7'); for (const d of this.drops ?? []) this.#ball(d.x - 1.5, d.y - 2, 2.5, 2.5, '#fff');
    if (this.aim) { this.#arc(this.aim[0], this.aim[1], 24, 0, TAU, 4, 'rgba(255,255,255,.6)'); }
    c.save(); c.translate(w / 2, h - 46 * k); c.scale(k, k); this.#ball(0, 44, 88, 16, 'rgba(20,40,30,.4)'); c.save(); c.rotate(this.angle); const kick = this.aim ? Math.sin(this.t * 40) * 1.5 : 0;
    this.#shape(q.low, [[-31, 22], [-25, -76 + kick], [25, -76 + kick], [31, 22]]); this.#shape(q.main, [[-31, 22], [-25, -76 + kick], [12, -76 + kick], [14, 22]]); this.#ball(0, 20, 31, 24, q.low); c.fillStyle = '#ffd15a'; c.fillRect(-32, -88 + kick, 64, 17); c.fillRect(-32, -20, 64, 9); this.#ball(0, -88 + kick, 32, 8, '#fff0cf'); this.#ball(0, -88 + kick, 24, 5.5, '#11607a'); c.restore();
    for (const x of [-46, 46]) { this.#ball(x, 18, 27, 27, '#7d4a28'); this.#ball(x, 18, 20, 20, '#d99a5c'); for (let i = 0; i < 4; i++) { c.save(); c.translate(x, 18); c.rotate((i * Math.PI) / 4 + this.angle); c.fillStyle = '#7d4a28'; c.fillRect(-20, -2.5, 40, 5); c.restore(); } this.#ball(x, 18, 7, 7, '#ffd15a'); } c.restore();
  }
  /** The dragon watches from the corner, and its eyes are getting heavy. */
  #dragon(x, y, k) {
    const { c, colors: q, t } = this, hop = Math.sin(this.happy * Math.PI) * 16; c.save(); c.translate(x, y - hop); c.scale(k, k);
    for (const s of [-1, 1]) { this.#shape(q.wing, [[s * 30, -50], [s * 78, -96 - hop], [s * 72, -62], [s * 84, -44], [s * 60, -34], [s * 40, -18]]); this.#shape('#ffd15a', [[s * 14, -118], [s * 27, -146], [s * 32, -110]]); }
    this.#ball(0, -26, 44, 42, q.low); this.#ball(0, -29, 41, 39, q.main); this.#ball(0, -20, 28, 32, '#fff0cf'); this.#ball(0, -86, 48, 41, q.low); this.#ball(0, -89, 46, 39, q.main); this.#ball(0, -72, 31, 21, q.light); this.#ball(-9, -80, 3, 3.5, INK); this.#ball(9, -80, 3, 3.5, INK);
    const wake = this.happy > 0.05 || Math.sin(t * 0.9) > 0.2; for (const s of [-19, 19]) { this.#ball(s, -99, 11, 12, '#fff'); this.#ball(s, -98, 7, 9, INK); this.#ball(s + 3, -102, 2.5, 2.5, '#fff'); c.save(); c.beginPath(); c.rect(s - 13, -114, 26, wake ? 9 : 17); c.clip(); this.#ball(s, -99, 12.5, 13.5, q.main); c.restore(); }
    this.#arc(0, -72, 11, 0.35, Math.PI - 0.35, 3.5); c.restore();
  }
}

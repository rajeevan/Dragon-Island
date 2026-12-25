// Every screen and button. The game tells it what to show; it answers with promises.
import { LANG, language, sign, t } from './lang.js';
import { COLORS } from './dragon.js';

const icon = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
const I = {
  pause: icon('<path d="M8 5v14M16 5v14"/>'), sound: icon('<path d="M4 9.500v5h3.500L12 19V5L7.500 9.500zM16 9a4.500 4.500 0 0 1 0 6M18.500 6a8.500 8.500 0 0 1 0 12"/>'), muted: icon('<path d="M4 9.500v5h3.500L12 19V5L7.500 9.500zM16.500 9.500l5 5M21.500 9.500l-5 5"/>'),
  close: icon('<path d="M6 6l12 12M18 6L6 18"/>'), lock: icon('<path d="M6 11h12v9H6zM8.500 11V8a3.500 3.500 0 0 1 7 0v3"/>'), check: icon('<path d="M5 13l5 5L19 7"/>'), play: icon('<path d="M8 5l11 7-11 7z" fill="currentColor"/>'),
};
const HEART = '<svg viewBox="0 0 40 38" aria-hidden="true"><path d="M20 35C8 26 3 20 3 12.500 3 6.500 7.500 3 12 3c3.500 0 6.500 2 8 5 1.500-3 4.500-5 8-5 4.500 0 9 3.500 9 9.500C37 20 32 26 20 35Z" fill="#f2385a" stroke="#8c1230" stroke-width="3" stroke-linejoin="round"/><path d="M9 12.500c0-2.500 1.500-4 3.500-4.300" stroke="#fff" stroke-width="3" stroke-linecap="round" fill="none"/></svg>';
const big = (text, id, w, h, size, tint) => `<svg class="big" viewBox="0 0 ${w} ${h}" role="img" aria-label="${text}"><defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset=".25" stop-color="#fff"/><stop offset=".9" stop-color="${tint}"/></linearGradient></defs><text x="50%" y="${h * 0.8}" text-anchor="middle" font-size="${size}" fill="url(#${id})">${text}</text></svg>`;
/** Names are typed by the player, so they are made safe before they join any HTML. */
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
export const LONGEST = 12;
const field = (id, label, value) => `<label for="${id}">${label}</label><input id="${id}" type="text" maxlength="${LONGEST}" autocomplete="off" autocapitalize="words" spellcheck="false" enterkeyhint="done" value="${esc(value ?? '')}">`;
const egg = (c) => `<svg viewBox="0 0 80 100" aria-hidden="true"><path d="M40 4C62 4 75 38 75 60a35 35 0 0 1-70 0C5 38 18 4 40 4Z" fill="#fff0cf" stroke="#cda766" stroke-width="4"/><g fill="${c.main}"><circle cx="27" cy="34" r="8"/><circle cx="58" cy="50" r="10"/><circle cx="30" cy="76" r="9"/></g><g fill="${c.wing}"><circle cx="47" cy="22" r="5"/><circle cx="17" cy="56" r="6"/><circle cx="54" cy="80" r="6"/></g></svg>`;

export class Hud {
  constructor(game) {
    this.game = game; const root = (this.root = document.getElementById('ui'));
    root.innerHTML = `
      <section class="screen title" data-screen="title"><header><h1></h1><p></p></header>
        <div class="depart"><button class="place" data-do="map"></button><button class="main" data-do="start"></button>
          <div class="languages" role="group">${Object.keys(LANG).map((l) => `<button data-do="speak" data-lang="${l}" lang="${l}">${LANG[l].language}</button>`).join('')}</div>
          <button class="quiet pale" data-do="parents"></button></div></section>
      <section class="screen play" data-screen="play">
        <div class="top"><div class="count">${HEART}<div class="num"></div></div><div class="track" role="progressbar" aria-valuemin="0" aria-valuemax="8"></div></div>
        <button class="round pause" data-do="pause">${I.pause}</button>
        <div class="cheer" aria-live="polite"></div><div class="hint"></div>
        <div class="talk"><p></p><button class="main" data-do="ok"></button></div>
        <div class="ask"><p class="why"></p><div class="sum"><b aria-live="polite"></b><button class="round say" data-do="say">${I.sound}</button></div><p class="words" aria-live="polite"></p><div class="answers"></div><button class="help" data-do="help"></button></div>
      </section>
      <section class="screen sheet" data-screen="sheet"><div class="card"></div></section>
      <div class="confetti" aria-hidden="true"></div>`;
    this.$ = (q) => root.querySelector(q); this.card = this.$('.card'); this.over = this.$('.sheet');
    const acts = {
      start: () => game.start(), map: () => this.map(), names: () => this.names(), parents: () => this.parents(), speak: (b) => game.speak(b.dataset.lang), pause: () => game.pause(),
      ok: () => this.done?.(true), answer: (b) => this.onAnswer?.(+b.dataset.n, b), help: () => this.onHelp?.(), say: () => this.sayNow?.(),
      resume: () => { this.shut(); game.resume(); }, home: () => { this.shut(); game.home(); }, mute: () => { game.mute(); this.paused(); }, shut: () => this.shut(),
      stop: (b) => { this.shut(); game.playFrom(+b.dataset.n); }, pick: (b) => this.picked?.(b.dataset.v),
      unlock: () => { game.save.data.openAll = true; game.save.write(); this.parents(); }, ask: () => this.parents(true), erase: () => { this.shut(); game.erase(); },
    };
    const press = (e) => { const b = e.target.closest('[data-do]'); if (b && !b.disabled) { game.sound.start(); if (b.dataset.do !== 'answer') game.sound.tap(); acts[b.dataset.do](b); } };
    root.addEventListener('click', press);
    addEventListener('keydown', (e) => {
      if (e.key === 'Escape') this.over.classList.contains('on') ? (this.closable && (this.shut(), game.resume())) : game.pause();
      if (this.onAnswer && /^[1-4]$/.test(e.key) && !this.over.classList.contains('on')) this.$(`.answers button:nth-child(${e.key})`)?.click();
    });
    this.speech = 'speechSynthesis' in window; this.$('.say').hidden = !this.speech;
    this.relabel();
  }
  relabel() {
    this.$('h1').innerHTML = big(t('title'), 'gt', 460, 84, 66, '#ffc2cf'); 
    this.root.querySelectorAll('.languages button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.lang === language()));
    this.$('[data-do=parents]').textContent = t('parents'); this.$('.pause').setAttribute('aria-label', t('pause')); this.$('.say').setAttribute('aria-label', t('say')); document.title = t('title');
  }
  show(name) {
    this.root.querySelectorAll('.screen:not(.sheet)').forEach((s) => s.classList.toggle('on', s.dataset.screen === name));
    this.ask(null); this.talk(null); this.hint(''); this.cheer('');
    if (name === 'title') {
      const who = this.game.save.data.player; this.$('.title header p').textContent = who ? t('hello', { player: who }) : t('sub');
      const g = this.game, d = g.save.data, all = d.done >= 6, due = g.learner.due().length >= 3 && d.name;
      this.$('[data-do=start]').innerHTML = !d.color ? t('start') : `${due ? t('feed', { name: esc(d.name) }) : all ? t('again') : t('go')}<small>${due ? t('snackSub') : all ? t('stops', {}, 0) : t('next', { stop: t('stops', {}, d.done) })}</small>`;
      this.$('.place').innerHTML = `<i>${egg(COLORS[d.color] ?? COLORS.ember)}</i><span>${d.name ? esc(d.name) : t('map')}<small>${d.name ? t('map') : `${d.done} / 6`}</small></span><b>${HEART}${d.hearts}</b>`; this.$('.place').hidden = !d.color;
    }
  }
  hearts(n, bump) { this.$('.num').innerHTML = big(String(n), 'gn', 44 + 46 * String(n).length, 92, 86, '#8fe04a'); if (bump) this.$('.count').animate?.([{ transform: 'scale(1.14)' }, { transform: 'scale(1)' }], { duration: 260, easing: 'ease-out' }); }
  progress(n, of = 8) { const e = this.$('.track'); e.hidden = n === null; e.innerHTML = Array.from({ length: of }, (_, i) => `<i class="${i < n ? 'on' : ''}"></i>`).join(''); e.setAttribute('aria-valuenow', n ?? 0); e.setAttribute('aria-valuemax', of); }
  hint(text) { const h = this.$('.hint'); if (text) h.textContent = text; h.classList.toggle('on', !!text); }
  cheer(text) { const c = this.$('.cheer'); c.classList.remove('on'); if (!text) return; c.textContent = text; void c.offsetWidth; c.classList.add('on'); }
  /** A line of story with one button. */
  talk(text, button) {
    const box = this.$('.talk'); box.classList.toggle('on', !!text); if (!text) { this.done = null; return null; }
    box.querySelector('p').textContent = text; box.querySelector('button').textContent = button;
    return new Promise((r) => { this.done = () => { this.done = null; box.classList.remove('on'); r(); }; });
  }
  /** Shows a sum. `on.answer(n)` returns true when right. */
  ask(q, choices, on) {
    const box = this.$('.ask'); box.classList.toggle('on', !!q); this.onAnswer = this.onHelp = null; if (!q) { if (this.speech) speechSynthesis.cancel(); return; }
    this.$('.why').textContent = q.why === 'reminder' ? t('remember') : q.why === 'again' ? t('once') : ''; this.$('.why').hidden = q.why === 'learn';
    this.$('.sum b').innerHTML = `${q.a} ${sign(q.op)} ${q.b} = <i>?</i>`;
    this.words(t(q.op === '+' ? 'plus' : q.op === '-' ? 'minus' : q.a === 1 ? 'times1' : 'times', q));
    this.$('.answers').innerHTML = choices.map((n) => `<button data-do="answer" data-n="${n}">${n}</button>`).join('');
    this.onHelp = on.help; this.helpLabel(q.help); this.sayNow = () => this.say(t(q.op === '+' ? 'sayPlus' : q.op === '-' ? 'sayMinus' : 'sayTimes', q));
    this.onAnswer = (n, b) => {
      if (on.answer(n)) { b.classList.add('right'); this.$('.sum i').textContent = n; this.$('.sum i').className = 'got'; this.onAnswer = this.onHelp = null; }
      else { b.classList.add('wrong'); b.disabled = true; }
    };
  }
  helpLabel(help) { this.$('.help').textContent = t(help === 2 ? 'count' : 'show'); this.$('.help').hidden = help === null; }
  words(text, count) { const w = this.$('.words'); w.textContent = text; w.classList.toggle('counting', !!count); }
  point(n) { this.$(`.answers [data-n="${n}"]`)?.classList.add('point'); }
  say(text) { if (!this.speech) return; const u = new SpeechSynthesisUtterance(text); u.lang = { en: 'en-GB', nl: 'nl-NL', de: 'de-DE' }[language()]; u.rate = 0.85; speechSynthesis.cancel(); speechSynthesis.speak(u); }
  /** How much of the screen the question covers: [right, bottom], in pixels. */
  covered() {
    const r = (this.$('.ask.on') ?? this.$('.talk.on'))?.getBoundingClientRect(); if (!r) return [0, 0];
    return innerWidth > innerHeight && innerHeight <= 560 ? [innerWidth - r.left, 0] : [0, innerHeight - r.top];
  }

  /** The free height on the start screen: from, to, in pixels. */
  gap() { const a = this.$('.title header').getBoundingClientRect().bottom + 4, b = this.$('.depart').getBoundingClientRect().top - 6; return [a, Math.max(a + 80, b)]; }

  sheet(html, closable = true) { this.card.innerHTML = html; this.closable = closable; this.over.classList.add('on'); this.card.scrollTop = 0; }
  shut() { this.over.classList.remove('on'); this.picked = null; }
  choose(html) { this.sheet(html, false); return new Promise((r) => { this.picked = (v) => { this.shut(); r(v); }; }); }
  eggs() { return this.choose(`<h2>${t('choose')}</h2><p>${t('chooseSub')}</p><div class="eggs">${Object.entries(COLORS).map(([k, c], i) => `<button data-do="pick" data-v="${k}" aria-label="${t('egg')} ${i + 1}">${egg(c)}</button>`).join('')}</div>`); }
  /** Asks for a name; resolves to what was typed, which may be empty. */
  player() { const p = this.choose(`<h2>${t('who')}</h2><p>${t('whoSub')}</p><form>${field('who', t('yourName'), '')}<button class="main">${t('ok')}</button></form>`); this.#form(() => this.picked?.(this.#typed('who'))); return p; }
  async name() {
    for (;;) {
      const p = this.choose(`<h2>${t('name')}</h2><p>${t('nameSub')} ${t('orPick')}</p><form>${field('dragon', t('dragonName'), '')}<button class="main">${t('ok')}</button></form><div class="names">${t('names').map((n) => `<button data-do="pick" data-v="${n}">${n}</button>`).join('')}</div>`);
      this.#form(() => { const n = this.#typed('dragon'); if (n) this.picked?.(n); else this.card.querySelector('input').focus(); });
      const n = await p; if (n) return n;
    }
  }
  /** Both names, to change them later. An empty dragon name keeps the old one. */
  names() {
    const d = this.game.save.data;
    this.sheet(`<h2>${t('names2')}</h2><form>${field('who', t('yourName'), d.player)}${d.name ? field('dragon', t('dragonName'), d.name) : ''}<button class="main">${t('ok')}</button></form>`);
    this.#form(() => { d.player = this.#typed('who'); if (d.name) d.name = this.#typed('dragon') || d.name; this.game.save.write(); this.shut(); this.show('title'); });
  }
  #typed(id) { return document.getElementById(id).value.trim().slice(0, LONGEST); }
  #form(done) { this.card.querySelector('form').addEventListener('submit', (e) => { e.preventDefault(); document.activeElement?.blur(); this.game.sound.start(); this.game.sound.tap(); done(); }); }
  finish(name) { return this.choose(`${HEART}<h2>${this.game.save.data.player ? t('donePlayer', { name: esc(name), player: esc(this.game.save.data.player) }) : t('done', { name: esc(name) })}</h2><p>${t('doneSub', { name: esc(name) })}</p><p class="far">${t('far')}</p><button class="main" data-do="pick" data-v="ok">${t('home')}</button>`); }
  paused() { const m = this.game.save.data.muted; this.sheet(`<h2>${t('break')}</h2><button class="main" data-do="resume">${t('on')}</button><button class="quiet" data-do="mute">${m ? I.muted : I.sound}${t(m ? 'soundOff' : 'soundOn')}</button><button class="quiet" data-do="home">${t('home')}</button>`); }
  map() {
    const d = this.game.save.data;
    this.sheet(`<h2>${t('map')}</h2><ol class="stops">${t('stops').map((s, i) => { const open = d.openAll || i <= d.done; return `<li><button data-do="stop" data-n="${i}" ${open ? '' : 'disabled'} class="${i < d.done ? 'was' : ''}"><i>${i < d.done ? I.check : open ? I.play : I.lock}</i><span>${s}<small>${open ? t('learns', {}, i) : t('locked')}</small></span></button></li>`; }).join('')}</ol><button class="quiet" data-do="names">${t('names2')}</button><button class="main" data-do="shut">${t('close')}</button>`);
  }
  parents(sure) {
    const g = this.game, rows = g.learner.report(), any = rows.some((r) => r.solid + r.growing + r.shaky), n = g.learner.due().length;
    this.sheet(`<h2>${t('pTitle')}</h2>${any ? `<p>${n ? t('today', { n }) : t('today0')}</p><ul class="report">${rows.map((r) => { const left = r.total - r.solid - r.growing - r.shaky; return `<li><h3>${t('skills')[r.id]}</h3><div class="bar" aria-hidden="true">${[['solid', r.solid], ['growing', r.growing], ['shaky', r.shaky]].map(([k, v]) => `<i class="${k}" style="width:${(v / r.total) * 100}%"></i>`).join('')}</div><p>${[['solid', r.solid], ['growing', r.growing], ['shaky', r.shaky], ['left', left]].filter(([, v]) => v).map(([k, v]) => `<span class="${k}">${v} ${t(k)}</span>`).join('')}</p>${r.tricky.length ? `<p>${t('tricky', { list: r.tricky.map((q) => `${q.a} ${sign(q.op)} ${q.b}`).join(', ') })}</p>` : ''}</li>`; }).join('')}</ul>` : `<p>${t('pNone')}</p>`}<p class="how">${t('pHow')}</p>
      ${sure ? `<p><b>${t('resetSure')}</b></p><div class="two"><button class="stop" data-do="erase">${t('resetYes')}</button><button class="stop go" data-do="parents">${t('resetNo')}</button></div>` : `<div class="two"><button class="stop" data-do="unlock" ${g.save.data.openAll ? 'disabled' : ''}>${t(g.save.data.openAll ? 'unlocked' : 'unlock')}</button><button class="stop" data-do="ask">${t('reset')}</button></div>`}<button class="main" data-do="shut">${t('close')}</button>`);
  }
  confetti() { const c = ['#f2385a', '#f0602a', '#ffd54a', '#1f93b2', '#63b52f', '#fff4d8']; this.$('.confetti').innerHTML = Array.from({ length: 70 }, (_, i) => `<i style="left:${Math.random() * 100}%;background:${c[i % 6]};animation-duration:${2.2 + Math.random() * 2}s;animation-delay:${Math.random() * 0.9}s"></i>`).join(''); }
}

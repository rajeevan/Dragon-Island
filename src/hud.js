// Every screen and button. The game tells it what to show; it answers with promises.
import { Steps } from './steps.js';
import { formatTime } from './clock.js';
import { HELP_WAIT, HELP_WAITS, LIMITS, SHOW_ANSWERS } from './energy.js';
import { LANG, language, lessonName, sign, t } from './lang.js';
import { NumberLine } from './line.js';
import { ASKS, MOST, pickText, unitOf } from './measures.js';
import { CHOICE, button } from './pictures.js';
import { PAPER, paper, paperSums } from './paper.js';
import { mondayKey, weekHtml, weekReady } from './week.js';
import { BOSSES } from './bosses.js';
import { MOST as FAR } from './world.js';
import { apple, canInstall, install, onChange } from './install.js';
import { options } from './split.js';
import { clamp } from './util.js';
import { LESSONS, PER_ISLAND } from './lessons.js';
import { Speech } from './speech.js';
import { reportHtml, trendHtml } from './report.js';
import { COLORS } from './dragon.js';
import { CHALLENGE, LANDS, SHAPES } from './lands.js';
import { DYES, HAIRS, SKINS } from './clothes.js';
import { closeStudio, thumb } from './thumbs.js';
import { pack, unpack } from './move.js';
import qrcode from 'qrcode-generator';
import { cloud, serverStore } from './stores.js';
import { groups, pinOk, readCode } from './vault.js';
import { STICKERS, setTogether, sumOk, togetherOn } from './together.js';
import { readRoomCode } from './room.js';
import { SERVER, cleanServer, readLink, serverAddress, serverAnswers, serverPart, shownServer } from './address.js';
import { ITEM, ITEMS, SLOTS, buy, outfit, owns, purse, wear } from './wardrobe.js';

const icon = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
const I = {
  pause: icon('<path d="M8 5v14M16 5v14"/>'), sound: icon('<path d="M4 9.500v5h3.500L12 19V5L7.500 9.500zM16 9a4.500 4.500 0 0 1 0 6M18.500 6a8.500 8.500 0 0 1 0 12"/>'), muted: icon('<path d="M4 9.500v5h3.500L12 19V5L7.500 9.500zM16.500 9.500l5 5M21.500 9.500l-5 5"/>'),
  back: icon('<path d="M9 6h11v12H9l-6-6zM12.500 9.500l5 5M17.500 9.500l-5 5"/>'), close: icon('<path d="M6 6l12 12M18 6L6 18"/>'), lock: icon('<path d="M6 11h12v9H6zM8.500 11V8a3.500 3.500 0 0 1 7 0v3"/>'), check: icon('<path d="M5 13l5 5L19 7"/>'), play: icon('<path d="M8 5l11 7-11 7z" fill="currentColor"/>'),
};
const HEART = '<svg viewBox="0 0 40 38" aria-hidden="true"><path d="M20 35C8 26 3 20 3 12.500 3 6.500 7.500 3 12 3c3.500 0 6.500 2 8 5 1.500-3 4.500-5 8-5 4.500 0 9 3.500 9 9.500C37 20 32 26 20 35Z" fill="#f2385a" stroke="#8c1230" stroke-width="3" stroke-linejoin="round"/><path d="M9 12.500c0-2.500 1.500-4 3.500-4.300" stroke="#fff" stroke-width="3" stroke-linecap="round" fill="none"/></svg>';
const STAR = '<svg viewBox="0 0 40 38" aria-hidden="true"><path d="M20 3l5 10.500 11.500 1.500-8.500 8 2.200 11.500L20 29 9.800 34.500 12 23 3.500 15 15 13.500Z" fill="#ffd23a" stroke="#9a5a08" stroke-width="3" stroke-linejoin="round"/><path d="M13.500 17.500l4-.6 1.500-3.300" stroke="#fff" stroke-width="2.500" stroke-linecap="round" stroke-linejoin="round" fill="none"/></svg>';
const CHARMS = { heart: HEART, star: STAR };
const SHIRT = '<svg viewBox="0 0 40 38" aria-hidden="true"><path d="M14 4L4 9.500 7 18l5-1.500V34h16V16.500L33 18l3-8.500L26 4c-1.500 4-10.500 4-12 0Z" fill="#1f93b2" stroke="#11607a" stroke-width="3" stroke-linejoin="round"/></svg>';
const PACK = '<svg viewBox="0 0 40 40" aria-hidden="true"><path d="M5 17h30v19H5z" fill="#1f93b2"/><path d="M3 11h34v7H3z" fill="#2fb4d0"/><path d="M17 11h6v25h-6z" fill="#ffd54a"/><path d="M20 11C10 11 10 2 15 3c3 .6 5 8 5 8s2-7.400 5-8c5-1 5 8-5 8Z" fill="none" stroke="#f2a52c" stroke-width="3"/></svg>';
const MEDAL = '<svg viewBox="0 0 60 70" aria-hidden="true"><path d="M14 2h13l7 26-12 4z" fill="#f2385a"/><path d="M46 2H33l-7 26 12 4z" fill="#1f93b2"/><circle cx="30" cy="46" r="21" fill="#ffd23a" stroke="#a86a1c" stroke-width="4"/><path d="m30 33 4 8.500 9 1.200-6.600 6.300 1.700 9L30 53.500 21.900 58l1.700-9-6.600-6.300 9-1.200z" fill="#fff6de"/></svg>', CLOCK = icon('<circle cx="12" cy="13" r="8"/><path d="M12 9v4l3 2M9 2h6"/>');
const dots = (c) => `<svg viewBox="0 0 60 60" aria-hidden="true">${[[12, 44, 5], [22, 26, 7], [36, 40, 6], [46, 18, 8], [50, 46, 4]].map(([x, y, q], i) => `<circle cx="${x}" cy="${y}" r="${q}" fill="${c[i % c.length]}"/>`).join('')}</svg>`;
const BALLOONS = [['#f2385a', '#b81f40'], ['#2f9be0', '#1a62a8'], ['#ffc93a', '#e0922a'], ['#63b52f', '#34701a'], ['#9a5fd0', '#5f3596'], ['#ff8a3a', '#c9541a']];
const balloon = (c, low, i) => `<svg viewBox="0 0 100 190" aria-hidden="true"><path d="M50 122q14 18 0 34t2 34" fill="none" stroke="#fff6de" stroke-width="3" stroke-linecap="round"/><path d="M50 116 40 128h20z" fill="${low}"/><path d="M50 4C22 4 6 26 6 52c0 32 26 66 44 66s44-34 44-66C94 26 78 4 50 4Z" fill="${low}"/><path d="M49 5C23 5 8 27 8 51c0 28 22 58 40 60 20-4 38-32 38-60C86 27 74 5 49 5Z" fill="${c}"/>${i % 2 ? '<path d="m48 44 6 12 13 2-10 9 3 13-12-6-12 6 3-13-10-9 13-2z" fill="#fff" opacity=".55"/>' : ''}<ellipse cx="30" cy="32" rx="9" ry="14" fill="#fff" opacity=".75" transform="rotate(28 30 32)"/></svg>`;
const TRAIL = { glitter: dots(['#ffc93a', '#ffe08a']), bubbles: dots(['#8fd8f0', '#5fc8de']), petals: dots(['#ff8fb8', '#ffc4dc']), confetti: dots(['#f2385a', '#ffc93a', '#2f9be0', '#63b52f']), rainbow: dots(['#f2385a', '#f2a52c', '#63b52f', '#2f9be0', '#9a5fd0']) };
const big = (text, id, w, h, size, tint) => `<svg class="big" viewBox="0 0 ${w} ${h}" role="img" aria-label="${text}"><defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset=".25" stop-color="#fff"/><stop offset=".9" stop-color="${tint}"/></linearGradient></defs><text x="50%" y="${h * 0.8}" text-anchor="middle" font-size="${size}" fill="url(#${id})">${text}</text></svg>`;
/** Names are typed by the player, so they are made safe before they join any HTML. */
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
export const LONGEST = 12;
const pinField = (id, label) => `<label for="${id}">${label}</label><input id="${id}" type="password" inputmode="numeric" pattern="[0-9]*" maxlength="12" autocomplete="off" enterkeyhint="done">`;
const codeField = (id, label, value = '') => `<label for="${id}">${label}</label><input id="${id}" type="text" maxlength="40" autocomplete="off" autocapitalize="characters" spellcheck="false" enterkeyhint="next" value="${esc(value)}">`;
/** Why a room closed or couldn't be joined, in words for a child. */
const bye = (why) => (why && t('roomBye', {}, why)) || t('roomBye', {}, 'offline');
/** The link that invites friends into a room. It names the room's server when that isn't the usual one. */
const roomLink = (code, server) => { const u = new URL(location.href); u.hash = `room=${code}${serverPart(server)}`; return u.href; };
/** The server an address names, as a parent reads it, ready to go into HTML. */
const where = (s) => esc(shownServer(s));
const qrSvg = (text) => { const q = qrcode(0, 'M'); q.addData(text); q.make(); return q.createSvgTag({ cellSize: 4, margin: 2, scalable: true }); };
const field = (id, label, value) => `<label for="${id}">${label}</label><input id="${id}" type="text" maxlength="${LONGEST}" autocomplete="off" autocapitalize="words" spellcheck="false" enterkeyhint="done" value="${esc(value ?? '')}">`;
const egg = (c) => `<svg viewBox="0 0 80 100" aria-hidden="true"><path d="M40 4C62 4 75 38 75 60a35 35 0 0 1-70 0C5 38 18 4 40 4Z" fill="#fff0cf" stroke="#cda766" stroke-width="4"/><g fill="${c.main}"><circle cx="27" cy="34" r="8"/><circle cx="58" cy="50" r="10"/><circle cx="30" cy="76" r="9"/></g><g fill="${c.wing}"><circle cx="47" cy="22" r="5"/><circle cx="17" cy="56" r="6"/><circle cx="54" cy="80" r="6"/></g></svg>`;

export class Hud {
  constructor(game) {
    this.game = game; const root = (this.root = document.getElementById('ui'));
    root.innerHTML = `
      <div class="tags" aria-hidden="true"></div>
      <section class="screen title" data-screen="title"><header><h1></h1><p></p></header>
        <div class="depart"><div class="pair"><button class="place" data-do="map"></button><button class="place dressing" data-do="wardrobe"></button></div><button class="main" data-do="start"></button>
          <div class="languages" role="group">${Object.keys(LANG).map((l) => `<button data-do="speak" data-lang="${l}" lang="${l}">${LANG[l].language}</button>`).join('')}</div>
          <button class="quiet pale" data-do="parents"></button><button class="quiet pale install" data-do="install" hidden></button></div></section>
      <section class="screen play" data-screen="play">
        <div class="top"><div class="count"><span class="charm"></span><div class="num"></div></div><div class="track" role="progressbar" aria-valuemin="0" aria-valuemax="100"></div></div>
        <button class="round pause" data-do="pause">${I.pause}</button>
        <div class="cheer" aria-live="polite"></div><div class="hint"></div>
        <div class="talk"><p></p><button class="main" data-do="ok"></button><button class="quiet" data-do="more" hidden></button></div>
        <div class="ask"><div class="race" hidden><i class="ghost"></i><i class="mine"></i><b></b></div><p class="why"></p><p class="tale" hidden></p><div class="sum"><b aria-live="polite"></b><button class="round say" data-do="say">${I.sound}</button></div><div class="split" hidden></div><p class="words" aria-live="polite"></p><div class="ways" hidden></div><div class="answers"></div><button class="help" data-do="help"></button><button class="help friend" data-do="askFriend" hidden></button></div>
        <div class="watch" hidden><p></p><b></b><div class="answers"></div></div>
        <div class="stickers waiting" role="group" hidden></div>
      </section>
      <section class="screen dress" data-screen="dress">
        <div class="top"><div class="count"><span class="charm"></span><div class="num"></div></div></div><button class="round pause" data-do="leave">${I.close}</button>
        <div class="closet"><div class="tabs" role="group"></div><div class="slots" role="group"></div><div class="items"></div><p class="tell" aria-live="polite"></p><button class="main" data-do="closet"></button></div>
      </section>
      <section class="screen world" data-screen="world"><header><h2></h2><p aria-live="polite"></p></header><div class="isles"></div><div class="zoom"><button class="round" data-do="zoomIn"><svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg></button><button class="round" data-do="zoomOut"><svg viewBox="0 0 24 24"><path d="M5 12h14"/></svg></button></div><button class="main" data-do="home"></button></section>
      <section class="screen camp" data-screen="camp"><header><h2></h2><p aria-live="polite"></p></header><div class="depart"><ul class="crew"></ul><div class="stickers" role="group"></div><button class="main" data-do="tripPick"></button><button class="quiet pale" data-do="campOpen"></button><button class="quiet pale" data-do="campLeave"></button></div></section>
      <div class="mini" hidden><canvas></canvas><header><p aria-live="polite"></p><button class="stop" data-do="enough"></button></header></div>
      <section class="screen sheet" data-screen="sheet"><div class="card"></div></section>
      <div class="bubbles"></div>
      <div class="confetti" aria-hidden="true"></div>`;
    this.$ = (q) => root.querySelector(q); this.card = this.$('.card'); this.over = this.$('.sheet');
    const acts = {
      start: () => game.start(), map: () => game.openWorld(), isle: (b) => { if (!this.dragged) game.visit(+b.dataset.n); }, zoomIn: () => game.zoomMap(game.world.zoom * 1.6), zoomOut: () => game.zoomMap(game.world.zoom / 1.6), wardrobe: () => game.wardrobe(), tab: (b) => this.#tab(b.dataset.v), slot: (b) => this.#slot(b.dataset.v), item: (b) => this.#item(b.dataset.v), closet: () => this.#closet(), leave: () => this.leave(), names: () => this.names(), parents: () => this.parents(), speak: (b) => game.speak(b.dataset.lang), pause: () => game.pause(),
      ok: () => this.done?.(true), more: () => this.done?.(false), enough: () => game.mini?.finish(), limit: (b) => { game.save.data.limit = +b.dataset.v; game.save.write(); const at = this.card.scrollTop; this.report(); this.card.scrollTop = at; }, helpWait: (b) => { game.save.data.helpWait = +b.dataset.v; game.save.write(); const at = this.card.scrollTop; this.report(); this.card.scrollTop = at; }, way: (b) => this.onWay?.(b.dataset.v), jump: (b) => this.onJump?.(+b.dataset.n), shapes: () => { this.shut(); game.playShapes(); }, challenge: () => { this.shut(); game.playChallenge(); }, install: async () => { if (apple()) { this.sheet(`<h2>${t('install')}</h2><p class="how">${t('installApple')}</p><button class="main" data-do="shut">${t('ok')}</button>`); return; } await install(); }, answer: (b) => { if (!this.locked) this.onAnswer?.(+b.dataset.n, b); }, boss: (b) => { this.shut(); game.playBoss(+b.dataset.n); }, quest: (b) => { this.shut(); game.playQuest(+b.dataset.n); }, week: (b) => { this.card.querySelector('.week').innerHTML = weekHtml(game, +b.dataset.v); }, print: () => this.#print(), paper: () => this.#savePaper(), help: () => this.onHelp?.(), say: () => this.sayNow?.(),
      resume: () => { this.shut(); game.resume(); }, home: () => { this.shut(); if (game.picking) { game.picking = false; game.playTogether(); } else game.home(); },
      tripPick: () => game.pickTrip(), askFriend: () => game.friendAsk?.(), campOpen: () => game.together.open(true), campLeave: () => game.home(), sticker: (b) => game.together.cheer(b.dataset.v),
      together: () => this.together(), togOn: () => { setTogether(true); this.together(); }, togOff: () => { setTogether(false); if (game.together.on) game.home(); this.together(); }, togHost: () => this.#roomTry(async () => { await game.together.host(); this.together(); }),
      togPays: () => { const d = game.save.data; d.togetherPays = d.togetherPays === false; game.save.write(); this.together(); },
      togCopy: (b) => this.#copyRoom(b.dataset.v), server: () => this.serverPage(), serverUsual: () => this.#useServer(SERVER),
      linkRoom: () => this.#roomTry(async () => { await game.together.join(this.pendingRoom, this.pendingServer); this.pendingRoom = this.pendingServer = null; this.shut(); game.playTogether(); }), linkNo: () => { this.pendingRoom = this.pendingServer = null; this.together(); },
      linkSync: () => this.#cloudTry(async () => { const s = this.pendingServer; await cloud.useServer(s); this.pendingServer = null; this.cloud(t('serverNow', { server: shownServer(s) })); }), linkSyncNo: () => { this.pendingSync = this.pendingServer = null; this.cloud(); }, togCamp: () => { this.shut(); game.playTogether(); }, togLeave: () => { game.home(); this.together(); }, togRemove: (b) => this.#roomTry(async () => { await game.together.remove(+b.dataset.n); this.together(); }), mute: () => { game.mute(); this.paused(); }, shut: () => this.shut(),
      stop: (b) => { this.shut(); game.playFrom(+b.dataset.n); }, pick: (b) => this.picked?.(b.dataset.v),
      cloud: () => this.cloud(), cloudBack: () => this.cloud(), cloudRemove: () => this.cloud('', true), cloudLink: (b) => this.#copyLink(b.dataset.v), cloudDevices: () => this.#devices(), cloudDrop: (b) => this.#cloudTry(async () => { await cloud.removeDevice(+b.dataset.n); await this.#devices(); }),
      cloudForget: () => this.#cloudTry(async () => { await cloud.forget(); this.#unsync(); this.cloud(t('cForgot')); }), cloudRemoveYes: () => this.#cloudTry(async () => { await cloud.remove(); this.#unsync(); this.cloud(t('cRemoved')); }), cloudCancel: () => this.#cloudTry(async () => { await cloud.forget(); this.cloud(t('cJoinNo')); }),
      unlock: () => { game.save.data.openAll = true; game.save.write(); this.report(); }, move: () => this.move(), saveFile: () => this.#saveFile(), copyText: () => this.#copyText(), pickFile: () => this.card.querySelector('#file').click(), readText: () => this.#check(this.card.querySelector('#code').value), undo: () => this.#compare(game.save.before, 'undoAsk'), swap: () => { const p = this.incoming; this.shut(); game.replace(p); if (cloud.on && !game.save.ready.includes(serverStore)) game.save.ready.push(serverStore); this.sheet(`<h2>${t('moved')}</h2><p class="loaded">${this.#who(p)}</p><button class="main" data-do="shut">${t('ok')}</button>`); },
      switch: (b) => { const d = game.save.data, k = b.dataset.v; d[k] = d[k] === false; game.save.write(); const at = this.card.scrollTop; this.report(); this.card.scrollTop = at; }, ask: () => this.report(true), keep: () => this.report(), key: (b) => this.onKey?.(b.dataset.k), erase: () => { this.shut(); game.erase(); },
    };
    const press = (e) => { const b = e.target.closest('[data-do]'); if (b && !b.disabled) { game.sound.start(); if (b.dataset.do !== 'answer') game.sound.tap(); acts[b.dataset.do](b); } };
    root.addEventListener('click', press); this.#mapHands();
    addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && game.mode === 'dress') { this.leave(); return; }
      if (e.key === 'Escape') this.over.classList.contains('on') ? (this.closable && (this.shut(), game.resume())) : game.pause();
      if (this.onKey && !this.over.classList.contains('on')) { const k = { Backspace: 'back', Enter: 'ok' }[e.key] ?? (/^\d$/.test(e.key) ? e.key : null); if (k) { e.preventDefault(); this.onKey(k); } return; }
      if (this.onAnswer && this.$('.answers').offsetParent && !this.$('.answers').classList.contains('tray') && /^[1-4]$/.test(e.key) && !this.over.classList.contains('on')) this.$(`.answers button:nth-child(${e.key})`)?.click();
    });
    this.speech = new Speech();
    this.relabel();
  }
  relabel() {
    
    this.root.querySelectorAll('.languages button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.lang === language()));
    this.$('[data-do=parents]').textContent = t('parents'); this.$('.play .pause').setAttribute('aria-label', t('pause')); this.$('.dress .pause').setAttribute('aria-label', t('close')); this.$('.say').setAttribute('aria-label', t('say')); document.title = t('title');
  }
  /** Covers the view while a new island is built. */
  cover(text) { if (text) document.getElementById('loading').textContent = text; document.body.classList.toggle('ready', !text); }
  show(name) {
    this.root.querySelectorAll('.screen:not(.sheet)').forEach((s) => s.classList.toggle('on', s.dataset.screen === name));
    this.ask(null); this.talk(null); this.hint(''); this.cheer('');
    if (name === 'world') { this.$('.world h2').textContent = t('world'); this.$('.world p').textContent = t('worldSub'); this.$('.world .main').textContent = t('back'); this.$('.world').classList.remove('away'); }
    if (name === 'camp') { for (const box of this.root.querySelectorAll('.stickers')) if (!box.children.length) box.innerHTML = Object.entries(STICKERS).map(([k, e]) => `<button data-do="sticker" data-v="${k}" aria-label="${t('stickers')}">${e}</button>`).join(''); this.crew(); }
    if (name === 'title') {
      this.#installButton(); this.$('[data-do=parents]').innerHTML = `${t('parents')}${weekReady(this.game) ? `<small class="fresh">${t('weekFresh')}</small>` : ''}`;
      const land = t('lands', {}, this.game.land); this.$('h1').innerHTML = big(land, 'gt', Math.max(400, land.length * 36), 84, 66, '#ffc2cf');
      const who = this.game.save.data.player; this.$('.title header p').textContent = who ? t('hello', { player: who }) : t('sub');
      const g = this.game, d = g.save.data, all = d.done >= LESSONS.length, due = g.learner.due().length >= 3 && d.name;
      this.$('[data-do=start]').innerHTML = !d.color ? t('start') : `${due ? t('feed', { name: esc(d.name) }) : all ? t('again') : t('go')}<small>${due ? t('snackSub') : all ? t('stops', {}, LESSONS.length - 1) : `${t('next', { stop: t('stops', {}, d.done) })}`}</small>`;
      this.$('.place').innerHTML = `<i>${egg(COLORS[d.color] ?? COLORS.ember)}</i><span>${d.name ? esc(d.name) : t('map')}<small>${d.name ? t('map') : `${d.done} / ${LESSONS.length}`}</small></span>`; this.$('.pair').hidden = !d.color;
      const w = this.$('.dressing'); w.hidden = !d.name || !d.wears.look; w.setAttribute('aria-label', `${t('wardrobe')}, ${purse(d)}`); w.innerHTML = `<i>${SHIRT}</i><span><small>${t('wardrobe')}</small><b>${CHARMS[g.outfit.charm]}${purse(d)}</b></span>`;
    }
  }
  /** Hearts or stars, everywhere they are counted. */
  charm(kind) { this.root.querySelectorAll('.charm').forEach((e) => { e.innerHTML = CHARMS[kind]; }); }
  hearts(n, bump) { this.root.querySelectorAll('.num').forEach((e, i) => { e.innerHTML = big(String(n), `gn${i}`, 44 + 46 * String(n).length, 92, 86, '#8fe04a'); }); if (bump) this.$('.count').animate?.([{ transform: 'scale(1.14)' }, { transform: 'scale(1)' }], { duration: 260, easing: 'ease-out' }); }
  /** How far this stop is, from 0 to 1, in `of` parts. */
  progress(part, of = 8) {
    const e = this.$('.track'); e.hidden = part === null; if (part === null) return;
    if (e.children.length !== of) e.innerHTML = '<i><u></u></i>'.repeat(of); [...e.children].forEach((c, i) => { c.firstChild.style.width = `${Math.min(1, Math.max(0, part * of - i)) * 100}%`; }); e.setAttribute('aria-valuenow', Math.round(part * 100));
  }
  hint(text) { const h = this.$('.hint'); if (text) h.textContent = text; h.classList.toggle('on', !!text); }
  cheer(text) { const c = this.$('.cheer'); c.classList.remove('on'); if (!text) return; c.textContent = text; void c.offsetWidth; c.classList.add('on'); }
  /** A line of story with one button, or a choice of two. Resolves to true for the first one. */
  talk(text, button, other = '', even = false) {
    const box = this.$('.talk'); box.classList.toggle('on', !!text); box.classList.toggle('even', even); if (!text) { this.done = null; return null; }
    box.querySelector('p').textContent = text; box.querySelector('.main').textContent = button; const b = box.querySelector('.quiet'); b.textContent = other; b.hidden = !other;
    return new Promise((r) => { this.done = (yes) => { this.done = null; box.classList.remove('on'); r(yes); }; });
  }
  /** Whether parents keep the answers hidden after a wrong pick. */
  get secret() { return this.game.save.data.hideAnswers === true; }
  /** The number keys. What is typed shows in `slot`, and goes to `give`. */
  #keys(slot, give) {
    let typed = ''; const a = this.$('.answers'); a.classList.remove('sums'); a.classList.add('keys'); this.onAnswer = null; slot.textContent = '?';
    a.innerHTML = [1, 2, 3, 4, 5, 'back', 6, 7, 8, 9, 0, 'ok'].map((k) => `<button data-do="key" data-k="${k}" ${k === 'back' ? `aria-label="${t('clear')}"` : k === 'ok' ? `class="go" aria-label="${t('ok')}"` : ''}>${k === 'back' ? I.back : k === 'ok' ? I.check : k}</button>`).join('');
    this.onKey = (k) => {
      if (k === 'ok') { if (typed) { const n = +typed; typed = ''; give(n); } return; }
      typed = k === 'back' ? typed.slice(0, -1) : typed.length < 3 ? (typed === '0' ? '' : typed) + k : typed; slot.textContent = typed || '?';
    };
  }
  /** Sets what hangs beside the dragon: the clock, or a picture. */
  hang(q, showTarget = false, solved = false) {
    if (q.pic) { const help = q.help >= 2; this.game.pic.set(q, { help, solved }); if (help && q.op === 'r' && q.b) this.game.pic.align(); if (help && !solved) this.fill?.(); return; }
    this.game.clock.set(q.a, { add: q.b, labels: solved || q.help >= 2 || showTarget, target: showTarget, solved });
  }
  /** Shows a sum. `on.answer(n)` returns true when right. */
  ask(q, choices, on) {
    const box = this.$('.ask'); box.classList.toggle('on', !!q); this.friendButton(false); box.classList.remove('bow', 'choosing', 'lining', 'clocking', 'guided', 'over', 'early', 'thinking'); const my = (this.asked = (this.asked ?? 0) + 1); this.$('.ways').hidden = true; this.game.clock.hide(); this.game.pic.hide(); this.$('.track').classList.toggle('away', q?.op === 't' || !!q?.pic); this.lock(false); this.fill = null; this.onWay = this.onJump = this.again = null; this.onAnswer = this.onHelp = this.onKey = this.guiding = null; this.$('.split').hidden = true; if (!q) { this.speech.stop(); return; }
    const story = q.tale !== undefined; this.$('.why').textContent = q.label ?? (q.boss ? t('bossSays', { boss: q.boss }) : q.why === 'reminder' ? t('remember') : q.why === 'again' ? t('once') : ''); this.$('.why').hidden = !q.label && !q.boss && !['reminder', 'again'].includes(q.why);
    // The card never says what time the clock shows: reading it is part of the exercise.
    const isClock = q.op === 't', wait = (min) => (q.b >= 60 ? t(q.b === 60 ? 'clockHour' : 'clockHours', { n: q.b / 60 }) : t(min, { n: q.b })), clockAsk = isClock && (q.b ? t('clockAfter', { delta: wait('clockMinutes') }) : t('clockRead'));
    const unit = q.pic ? unitOf(q.op) : ''; this.$('.sum b').innerHTML = story || q.pic ? `<i>?</i>${unit}` : isClock ? (q.b ? `${t('clockLater', { delta: wait('clockMin') })}: <i>?</i>` : `<i>?</i>`) : q.form === 'missing' ? `${q.a} ${sign(q.op)} <i>?</i> = ${q.answer}` : q.form === 'match' ? `<i>?</i> = ${q.answer}` : `${q.a} ${sign(q.op)} ${q.b} = <i>?</i>`;
    const label = (n) => (isClock ? formatTime(n) : q.which ? (ASKS[q.op].words ? t(ASKS[q.op].words)[n] : 'ABC'[n]) : q.form === 'match' ? `${q.sums[n][0]} ${sign(q.op)} ${q.sums[n][1]}` : n); this.$('.answers').classList.toggle('sums', q.form === 'match' || isClock); this.$('.answers').classList.toggle('which', !!q.which); this.$('.answers').classList.remove('tray');
    const text = q.pic ? this.#asking(q) : story ? t('tales')[{ '+': '+', '-': '-', x: 'x' }[q.op]][q.tale].replace(/\{(\w+)\}/g, (_, k) => q[k]) : ''; this.$('.tale').hidden = !story; this.$('.tale').textContent = story ? text : ''; box.classList.toggle('hanging', !!q.pic);
    if (q.pic) this.hang(q); if (isClock) { box.classList.add('clocking'); this.hang(q, q.help >= 2 && q.b > 0); }
    const tale = !isClock && !q.pic && !story && t('scenes')[q.stop]?.[q.op + q.form]?.replace(/\{(\w+)\}/g, (_, k) => q[k]);
    this.words(q.pic ? text : story ? '' : isClock ? clockAsk : tale && !(q.op === 'x' && q.a === 1) ? tale : q.form === 'missing' ? t('missing') : q.form === 'match' ? t('match', q) : t(q.op === '+' ? 'plus' : q.op === '-' ? 'minus' : q.b > 3 ? (q.a === 1 ? 'rows1' : 'rows') : q.a === 1 ? 'times1' : 'times', q)); box.classList.toggle('long', isClock ? q.b > 0 : !story && !q.pic && q.a > 9 && q.b > 9);
    const ways = q.split && q.op !== 'x', help = () => { if (q.split) { on.help(); return; } pick(); on.help(); }; this.onHelp = help; this.helpLabel(isClock || q.pic || story ? 'hint' : q.split ? (ways ? 'ways' : 'hint') : q.help);
    this.sayNow = () => { if (isClock || q.pic || story) { this.say(isClock ? clockAsk : text); return; } const s = (b) => t(q.op === '+' ? 'sayPlus' : q.op === '-' ? 'sayMinus' : 'sayTimes', { a: q.a, b }); this.say(q.form === 'match' ? t('match', q) : q.form === 'missing' ? t('sayMissing', { sum: s(t('what')), answer: q.answer }) : tale ? tale : t('howMuch', { sum: s(q.b) })); };
    const right = (n) => { this.reveal(q); if (q.build) this.$('.sum b').innerHTML = `<i></i>${unit}`; this.$('.sum i').textContent = label(n); this.$('.sum i').className = 'got'; if (isClock || q.pic) this.hang(q, false, true); this.onAnswer = this.onHelp = this.onKey = null; }, wrong = [], hides = this.secret && q.form !== 'match' && !isClock && !q.which;
    const type = () => this.#keys(this.$('.sum i'), (n) => { if (on.answer(n)) right(n); else { wrong.push(n); if (this.guiding !== q) { this.onKey = null; pick(); } } });
    const pick = () => {
      if (this.onAnswer || !this.onHelp) return; if (q.build) { this.#tray(q, unit, (n) => { if (on.answer(n)) right(n); }); return; } if (hides && (wrong.length || q.type)) { if (!this.onKey) type(); return; } this.onKey = null; this.$('.sum i').textContent = '?'; const a = this.$('.answers'); a.classList.remove('keys');
      a.innerHTML = choices.map((n) => `<button data-do="answer" data-n="${n}" ${q.which ? `style="background:${CHOICE[n][0]};box-shadow:0 5px 0 ${CHOICE[n][1]}"` : ''} ${wrong.includes(n) ? 'disabled class="wrong"' : ''}>${label(n)}</button>`).join('');
      this.onAnswer = (n, b) => { if (on.answer(n)) { b.classList.add('right'); right(n); } else { wrong.push(n); if (this.guiding === q) return; if (hides) { this.onAnswer = null; pick(); } else { b.classList.add('wrong'); b.disabled = true; } } };
    };
    // Back from a helper to the four answers. Wrong ones stay crossed out. With hidden answers a wrong pick leaves the number keys, so nothing can be found by crossing out.
    this.again = () => { this.guiding = this.onAnswer = this.onKey = null; this.onHelp = help; pick(); };
    if (story && !q.race && !this.game.save.data.muted) this.say(text, true); // stories are read aloud by themselves
    if (!q.race) { const later = (sec, name) => { box.classList.add(name); this.game.wait(sec).then(() => { if (this.asked === my) box.classList.remove(name); }); }; const w = this.game.save.data.helpWait; later(SHOW_ANSWERS, 'early'); later(SHOW_ANSWERS + (HELP_WAITS.includes(w) ? w : HELP_WAIT), 'thinking'); }
    if (!q.type) { pick(); return; }
    // Typed answers: one try from memory. After a slip the four answers and the picture come to help.
    type(); if (!q.pic) this.words(t('typeIt'));
  }
  /** What a picture asks. */
  #asking(q) { const x = t('asks')[q.op === 'r' && q.b ? 'rb' : q.op]; return pickText(x, q.b).replace(/\{(\w+)\}/g, (_, k) => q[k]); }
  /** Writes down which sum is hidden in a story. */
  reveal(q) { if (q.tale !== undefined && !this.$('.sum b').textContent.includes('=')) this.$('.sum b').innerHTML = `${q.a} ${sign(q.op)} ${q.b} = <i>?</i>`; }
  /** The child puts an amount together from coins, planks or weights. Nothing is checked before the green button. */
  #tray(q, unit, give) {
    const a = this.$('.answers'), built = [], top = q.op === 'l' ? (q.a > 20 ? 60 : 20) : 120, sum = () => built.reduce((x, y) => x + y, 0), pic = this.game.pic; a.classList.remove('keys', 'sums', 'which'); a.classList.add('tray'); const list = q.build.filter((n) => n <= q.a);
    a.innerHTML = `${list.map((n) => `<button data-do="answer" data-n="${n}" aria-label="${t('puts')} ${n}"><img alt="" src="${button(q.op, n)}"></button>`).join('')}<span><button data-do="answer" data-n="0" class="undo" aria-label="${t('takeBack')}">${I.back}</button><button data-do="answer" data-n="-1" class="go" aria-label="${t('ok')}">${I.check}</button></span>`;
    const show = () => { pic.set(q, { built: [...built] }); this.$('.sum b').innerHTML = built.length ? `<small>${built.join(' + ')}${q.help >= 2 && built.length > 1 ? ` = ${sum()}` : ''}</small>` : `<i>?</i>${unit}`; a.querySelectorAll('button').forEach((b) => { const n = +b.dataset.n; b.disabled = n > 0 ? built.length >= MOST || sum() + n > top : !built.length; }); };
    this.onAnswer = (n) => { if (n > 0) { built.push(n); this.game.sound.tap(); this.words(this.#asking(q)); } else if (n === 0) built.pop(); else { give(sum()); if (!this.onAnswer) return; } show(); }; this.refresh = show; this.fill = () => { if (!built.length) built.push(Math.max(...list)); show(); }; show(); // the hint puts the first piece down
  }
  /** Holds the buttons for a moment. */
  lock(on) { this.locked = on; this.$('.answers').classList.toggle('locked', on); }
  /** The time left for a sum of the friendly monster: a bar that runs empty. */
  timeLeft(part, sec = 0) { const e = this.$('.race'); e.hidden = part === null; e.classList.toggle('clock', part !== null); if (part === null) return; e.querySelector('.mine').style.width = `${part * 100}%`; e.querySelector('.ghost').hidden = true; e.querySelector('b').textContent = Math.ceil(sec); }
  /** The side quest: how far the child is, and where the best time would be now. */
  race(part, sec = 0, best = 0) {
    const e = this.$('.race'); e.hidden = part === null; if (part === null) return; e.querySelector('.mine').style.width = `${Math.max(4, part * 100)}%`; e.querySelector('.ghost').style.left = `${Math.min(100, best ? (sec / best) * 100 : 0)}%`; e.querySelector('.ghost').hidden = !best; e.querySelector('b').textContent = `${Math.floor(sec / 60)}:${String(Math.floor(sec % 60)).padStart(2, '0')}`; e.setAttribute('aria-label', best ? t('questTime', { time: best }) : '');
  }
  /** A button on the title screen to put the game on the home screen, while it is not there yet. */
  #installButton() { const b = this.$('[data-do=install]'); if (!this.installWatch) { this.installWatch = true; onChange(() => this.#installButton()); } b.hidden = !canInstall(); b.textContent = t('install'); }
  /** The medal of a boss dragon. */
  medal(boss) { return this.choose(`<div class="prize">${MEDAL}</div><h2>${t('bossWin', { boss })}</h2><button class="main" data-do="pick" data-v="ok">${t('thanks')}</button>`); }
  /** The bow and arrow puzzle: the sum with a place for every number that was hit. `state` is 'right' or 'wrong' once all are filled. */
  shoot(p, hit, state = '') {
    const box = this.$('.ask'), s = sign(p.op), slot = (i) => `<i class="slot ${hit[i] === undefined ? '' : state || 'full'}">${hit[i] ?? '?'}</i>`; box.classList.add('on', 'bow'); box.classList.toggle('long', p.lead.length + p.slots > 2); this.$('.why').hidden = true; this.$('.split').hidden = true;
    const open = Array.from({ length: p.slots }, (_, i) => i); this.$('.sum b').innerHTML = `${[...p.lead, ...open.map(slot)].join(` ${s} `)} = ${p.goal}`; this.$('.help').textContent = t('hint'); this.$('.help').hidden = this.secret;
    const read = (a, b) => t(p.op === '+' ? 'sayPlus' : p.op === '-' ? 'sayMinus' : 'sayTimes', { a, b }), what = t('what'); this.sayNow = () => this.say(t('sayMissing', { sum: [...p.lead, ...open.map((i) => hit[i] ?? what)].reduce(read), answer: p.goal }));
  }
  /** Asks how the child wants to work out a plus or minus sum: split it, use the number line, or try alone. */
  ways(q, on) {
    this.reveal(q); const box = this.$('.ask'), ways = this.$('.ways'), [x, y] = q.split.parts, mark = (p) => `<path d="M${p} 55v18" stroke="#5a3418" stroke-width="3.500" stroke-linecap="round"/>`, back = q.op === '-' ? ' transform="matrix(-1 0 0 1 150 0)"' : '';
    this.guiding = q; this.onAnswer = this.onKey = this.onJump = null; this.$('.sum i').textContent = '?'; this.$('.split').hidden = true; box.classList.add('choosing'); box.classList.remove('lining'); ways.hidden = false; this.words(t('howTo'));
    const leg = (cx, fill, n) => `<rect x="${cx - 22}" y="50" width="44" height="32" rx="11" fill="${fill}"/><text x="${cx}" y="73" font-size="21" fill="#fff">${n}</text>`;
    ways.innerHTML = `<button data-do="way" data-v="split"><svg viewBox="0 0 150 86" aria-hidden="true"><text x="75" y="24" font-size="28" fill="#5a3418">${q.split.of}</text><path d="M66 31 46 48M84 31l20 17" stroke="#cda766" stroke-width="4" stroke-linecap="round"/>${leg(42, '#f0602a', x)}${leg(108, '#1f93b2', y)}</svg>${t('waySplit')}</button><button data-do="way" data-v="line"><svg viewBox="0 0 150 86" aria-hidden="true"><g${back}><path d="M10 64H140" stroke="#5a3418" stroke-width="5" stroke-linecap="round"/>${[20, 47, 75, 103, 130].map(mark).join('')}<path d="M20 52Q61-4 103 52" fill="none" stroke="#f0602a" stroke-width="4.500"/><path d="M103 52q13-24 27 0" fill="none" stroke="#1f93b2" stroke-width="4.500"/><circle cx="130" cy="64" r="11" fill="#f0602a" stroke="#fff" stroke-width="3"/></g></svg>${t('wayLine')}</button><button class="self" data-do="way" data-v="self">${t('waySelf')}</button>`;
    this.onWay = (v) => { box.classList.remove('choosing'); ways.hidden = true; this.onWay = null; if (v === 'split') { this.guiding = null; on.split(); } else if (v === 'line') this.#line(q, on); else { this.again(); this.helpLabel('ways'); this.words(''); on.self(); } };
  }
  /** The number line of src/line.js. Once the dragon is there, the four answers come back under it. */
  #line(q, on) {
    const box = this.$('.ask'), ways = this.$('.ways'), sg = q.op === '+' ? '+' : '−'; box.classList.add('lining'); ways.hidden = false;
    ways.innerHTML = `<svg class="line" tabindex="0" role="slider" aria-label="${t('wayLine')}"></svg><div class="jumps">${(q.b >= 10 ? [10, 1] : [1]).map((n) => `<button data-do="jump" data-n="${n}">${sg}${n}</button>`).join('')}</div>`;
    this.again(); this.guiding = 'line'; this.onHelp = on.other; this.$('.help').textContent = t('wayOther');
    const line = new NumberLine(ways.querySelector('.line'), q, this.game.save.data.lineNumbers !== false, (left, moved) => {
      box.classList.toggle('there', !left); if (moved) on.move(moved); this.words(left ? t(q.op === '+' ? 'lineOn' : 'lineBack', { n: left }) : t('lineEnd')); ways.querySelectorAll('.jumps button').forEach((b) => { b.disabled = +b.dataset.n > left; });
    }); this.onJump = (n) => line.to(line.pos + n);
  }
  /** Works a sum out in the small steps of src/split.js the child fills in. `on.step(part)` moves the picture, `on.slip()` is a wrong pick, `on.answer(n)` ends it. */
  guide(q, on) {
    const { of, steps, near, rest, left } = q.split, box = this.$('.split'), a = this.$('.answers'), color = COLORS[this.game.painted]?.main; this.reveal(q);
    // The sum itself becomes a small reminder, so the step is the biggest thing to see.
    this.onAnswer = this.onKey = this.onHelp = null; this.$('.sum i').textContent = '?'; a.classList.remove('keys', 'sums'); a.innerHTML = ''; box.hidden = false; this.$('.ask').classList.add('guided'); this.helpLabel(this.secret ? null : 3); this.words('');
    box.innerHTML = '<svg aria-hidden="true"></svg>'; const picture = new Steps(box.firstChild, q, { color, words: { tens: t('tensWord'), ones: t('onesWord'), later: t('laterWord') } }), soon = (at, ms) => { clearTimeout(this.stepTime); this.stepTime = setTimeout(() => { if (this.guiding === q) go(at); }, ms); };
    const go = (at) => {
      const s = steps[at]; let slips = 0; a.classList.remove('keys'); this.onKey = null; picture.show(at); on.step(s.part); this.words(t(s.say, { ...s, of, ten: s.c, rest, left, near, table: q.b, x: sign('x') }));
      const read = (b) => t(s.op === '+' ? 'sayPlus' : s.op === '-' ? 'sayMinus' : 'sayTimes', { a: s.a, b }); this.sayNow = () => this.say(s.ask === 'b' ? t('sayMissing', { sum: read(t('what')), answer: s.c }) : t('howMuch', { sum: read(s.b) }));
      a.innerHTML = options(s).map((n) => `<button data-do="answer" data-n="${n}">${n}</button>`).join(''); this.onHelp = () => { if (!this.secret) this.point(s.want); };
      const check = this.onAnswer = (n, b) => {
        if (n !== s.want && this.secret) { on.slip(); this.#keys([...box.querySelectorAll('.slot text')].at(-1), check); return; }
        if (n !== s.want) { b.classList.add('wrong'); b.disabled = true; on.slip(); if (++slips > 1) this.point(s.want); return; }
        b?.classList.add('right'); picture.show(at, true); this.onAnswer = this.onHelp = this.onKey = null;
        if (at < steps.length - 1) { on.good(at); soon(at + 1, 1100); return; }
        this.guiding = null; this.$('.ask').classList.add('over'); this.$('.sum i').textContent = n; this.$('.sum i').className = 'got'; on.answer(n);
      };
    };
    this.guiding = q; picture.show(-1); soon(0, 1000);
  }
  /** 0 to 2 is how much of the picture is there. 3: a sum in small steps. 'ways': a sum with a choice of helpers. 'hint': one from the tables. */
  helpLabel(help) { this.$('.help').textContent = t(help === 'ways' ? 'helpMe' : help === 'hint' || help === 'more' ? 'hint' : help === 2 ? 'count' : 'show'); this.$('.help').hidden = help === null; }
  words(text, count) { const w = this.$('.words'); w.textContent = text; w.classList.toggle('counting', !!count); }
  point(n) { this.$(`.answers [data-n="${n}"]`)?.classList.add('point'); }
  /** Reads a line aloud in the language of the game. The button shows that it is busy, the music steps back, and without a voice the child is told so. */
  say(text, quiet = false) {
    const b = this.$('.say'); this.speech.say(text, language(), (s) => { b.classList.toggle('busy', s === 'wait' || s === 'on'); this.game.sound.hush(s === 'on'); if (s === 'failed' && !quiet) this.words(t('noVoice')); });
  }
  /** How much of the screen the question covers: [right, bottom], in pixels. */
  covered() {
    const r = (this.$('.ask.on') ?? this.$('.talk.on'))?.getBoundingClientRect(); if (!r) return [0, 0];
    return innerWidth > innerHeight && innerHeight <= 560 ? [innerWidth - r.left, 0] : [0, innerHeight - r.top];
  }

  /** The free height on the start screen: from, to, in pixels. */
  gap() {
    if (this.game.mode === 'dress') { const a = this.$('.dress .top').getBoundingClientRect().bottom, r = this.$('.closet').getBoundingClientRect(), side = innerWidth > innerHeight; return side ? [20, innerHeight - 20, innerWidth - r.left] : [a, r.top - 6]; }
    const a = this.$('.title header').getBoundingClientRect().bottom + 4, b = this.$('.depart').getBoundingClientRect().top - 6; return [a, Math.max(a + 80, b)];
  }

  sheet(html, closable = true) { this.card.classList.remove('wide'); this.card.innerHTML = html; this.closable = closable; this.over.classList.add('on'); this.card.scrollTop = 0; }
  shut() { this.over.classList.remove('on'); this.picked = null; }
  choose(html) { this.sheet(html, false); return new Promise((r) => { this.picked = (v) => { this.shut(); r(v); }; }); }
  eggs() { return this.choose(`<h2>${t('choose')}</h2><p>${t('chooseSub')}</p><div class="eggs">${Object.entries(COLORS).map(([k, c], i) => `<button data-do="pick" data-v="${k}" aria-label="${t('egg')} ${i + 1}">${egg(c)}</button>`).join('')}</div>`); }
  kids() { const o = outfit(this.game.save.data), p = this.choose(`<h2>${t('kids')}</h2><p>${t('kidsSub')}</p><div class="eggs two-up">${['girl', 'boy'].map((k) => `<button data-do="pick" data-v="${k}"><img alt="" src="${thumb(ITEM[k], o)}">${t('items', {}, k)}</button>`).join('')}</div>`); closeStudio(); return p; }
  charms() { return this.choose(`<h2>${t('charms')}</h2><div class="eggs two-up">${['heart', 'star'].map((k) => `<button data-do="pick" data-v="${k}">${CHARMS[k]}${t('items', {}, k)}</button>`).join('')}</div>`); }
  /** A package was found on the path. Resolves to true to wear it now. */
  async found(id) { const p = this.choose(`<div class="prize">${this.#picture(ITEM[id])}</div><h2>${t('found')}</h2><p>${t('items', {}, id)}</p><button class="main" data-do="pick" data-v="yes">${t(ITEM[id].slot === 'trail' ? 'useNow' : 'wearNow')}</button><button class="quiet" data-do="pick" data-v="no">${t('later')}</button>`); closeStudio(); return (await p) === 'yes'; }

  // ---- The wardrobe. A tap shows how something looks; paying for it takes a second button.
  wardrobe() { this.show('dress'); this.hearts(purse(this.game.save.data)); this.#tab('kid'); }
  #tab(who) {
    const d = this.game.save.data; this.who = this.game.look = who;
    this.$('.tabs').innerHTML = [['kid', d.player || t('me')], ['dragon', d.name], ['more', t('more')]].map(([k, text]) => `<button data-do="tab" data-v="${k}" aria-pressed="${k === who}">${esc(text)}</button>`).join('');
    this.#slot(Object.keys(SLOTS).find((s) => SLOTS[s].who === who));
  }
  #slot(slot) {
    this.slot = slot; this.trial = null; this.game.clothe();
    this.$('.slots').innerHTML = Object.keys(SLOTS).filter((s) => SLOTS[s].who === this.who).map((s) => `<button data-do="slot" data-v="${s}" aria-pressed="${s === slot}">${t('slots', {}, s)}</button>`).join('');
    this.#fill(); this.$('.items').scrollLeft = 0; this.$('.items [aria-pressed=true]')?.scrollIntoView({ block: 'nearest', inline: 'center' });
  }
  #picture(item) {
    const { slot, id } = item, blob = ([a, b]) => `<i class="blob" style="background:linear-gradient(${a} 35%, ${b})"></i>`;
    if (slot === 'color') return egg(COLORS[id]); if (slot === 'charm') return CHARMS[id]; if (slot === 'trail') return TRAIL[id];
    const flat = { skin: SKINS, hair: HAIRS, dye: DYES }[slot]; return flat ? blob(flat[id]) : `<img alt="" src="${thumb(item, outfit(this.game.save.data))}">`;
  }
  #fill() {
    const d = this.game.save.data, on = this.trial ?? outfit(d)[this.slot], money = CHARMS[outfit(d).charm], none = SLOTS[this.slot].none;
    const tag = (i) => (owns(d, i.id) ? '' : i.price ? `<b>${money}${i.price}</b>` : `<b>${i.pack === undefined ? I.lock : PACK}</b>`);
    const card = (id, picture, more = '', has = true) => `<button data-do="item" data-v="${id}" aria-pressed="${(on ?? '') === id}" class="${has ? '' : 'new'}">${picture}<span>${id ? t('items', {}, id) : t('none')}</span>${more}</button>`;
    const box = this.$('.items'), at = box.scrollLeft; box.innerHTML = (none ? card('', `<i class="blob empty">${I.close}</i>`) : '') + ITEMS.filter((i) => i.slot === this.slot).map((i) => card(i.id, this.#picture(i), tag(i), owns(d, i.id))).join(''); box.scrollLeft = at; closeStudio();
    const i = this.trial && ITEM[this.trial], main = this.$('[data-do=closet]'), tell = this.$('.tell'), short = i?.price ? i.price - purse(d) : 0, land = i && t('lands', {}, i.gift ?? Math.floor((i.pack ?? 0) / PER_ISLAND));
    main.disabled = !!i && (!i.price || short > 0); main.innerHTML = i?.price ? `${t('get')} ${money}${i.price}` : t('done2'); main.hidden = !!i && !i.price;
    tell.innerHTML = !i ? '' : i.gift ? t('inGift', { land }) : !i.price ? t('inPack', { land }) : short > 0 ? `${t('short', { n: short })} ${money}` : t('tryOn');
    this.$('.closet').classList.toggle('trying', !!i);
  }
  #item(id) {
    const g = this.game, d = g.save.data;
    if (!id || owns(d, id)) { this.trial = null; wear(d, this.slot, id || null); g.save.write(); g.clothe(); } else { this.trial = id; g.clothe({ [this.slot]: id }); }
    (this.who === 'kid' ? g.kid : g.dragon).jump(); this.#fill();
  }
  #closet() {
    const g = this.game, d = g.save.data; if (!this.trial) { this.leave(); return; }
    if (!buy(d, this.trial)) return; wear(d, this.slot, this.trial); this.trial = null; g.save.write(); g.clothe(); g.sound.fanfare(); this.confetti(); g.dragon.jump(); g.kid.jump(); this.hearts(purse(d), true); this.#fill();
  }
  leave() { this.trial = null; this.game.home(); }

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
  /** Bubbles or balloons to pop, just for fun. Resolves when they are gone, or after a while. */
  bubbles(n, pop, balloons = false) {
    const box = this.$('.bubbles'); clearTimeout(this.bubbleTime); box.innerHTML = ''; this.bubblesDone?.(); this.bubblesDone = null; if (!n) return null;
    return new Promise((r) => {
      let left = n; const end = () => { clearTimeout(this.bubbleTime); box.innerHTML = ''; this.bubblesDone = null; r(); }; this.bubblesDone = end; this.bubbleTime = setTimeout(end, 9000);
      for (let i = 0; i < n; i++) { const b = document.createElement('button'), size = 62 + Math.random() * 40, tall = balloons ? size * 1.9 : size, [color, low] = BALLOONS[i % BALLOONS.length]; b.setAttribute('aria-label', t(balloons ? 'balloon' : 'bubble')); if (balloons) { b.className = 'balloon'; b.innerHTML = balloon(color, low, i); }
        b.style.cssText = `width:${size}px;height:${tall}px;left:${4 + (balloons ? ((i * 29) % 74 + Math.random() * 6) : Math.random() * 74)}%;animation-duration:${5 + Math.random() * 2.5}s;animation-delay:${Math.random() * 1.6}s`; b.addEventListener('pointerdown', () => { if (b.classList.contains('gone')) return; if (balloons) this.#scraps(box, b, color); b.classList.add('gone'); pop(n - left); if (!--left) setTimeout(end, 350); }); box.append(b); }
    });
  }
  /** The bits of rubber and paper that fly off a balloon. */
  #scraps(box, b, color) {
    const r = b.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.width * 0.6;
    for (let i = 0; i < 12; i++) { const e = document.createElement('i'), a = (i / 12) * 6.283 + Math.random() * 0.4, d = r.width * (0.7 + Math.random() * 0.8); e.style.cssText = `left:${x}px;top:${y}px;background:${i % 3 ? color : ['#fff', '#ffd54a'][i % 2]};--x:${Math.cos(a) * d}px;--y:${Math.sin(a) * d}px;--r:${Math.random() * 720 - 360}deg`; box.append(e); setTimeout(() => e.remove(), 700); }
  }
  /** The place for a small game, with a line that says what to do. An empty text takes it away. Returns the canvas. */
  mini(text) { const box = this.$('.mini'); box.hidden = !text; box.querySelector('p').textContent = text; box.querySelector('button').textContent = t('toBed'); return box.querySelector('canvas'); }
  /** The end of an island. Resolves to 'next' or 'home'. */
  finish(land) {
    const { name, player } = this.game.save.data, last = land === LANDS.length - 1, fill = { name: esc(name), player: esc(player ?? '') };
    const head = land ? t('got', { ...fill, gift: t('gift', {}, land) }) : player ? t('donePlayer', fill) : t('done', fill);
    return this.choose(`${CHARMS[this.game.outfit.charm]}<h2>${head}</h2>${last ? `<h3>${t('endAll')}</h3>` : ''}<p>${t(last ? 'endSub' : 'nextSub', fill)}</p>${last ? '' : `<button class="main" data-do="pick" data-v="next">${t('flyTo', { land: t('lands', {}, land + 1) })}</button>`}<button class="quiet" data-do="pick" data-v="quest">${CLOCK}${t('quest')}</button><button class="${last ? 'main' : 'quiet'}" data-do="pick" data-v="home">${t('home')}</button>`);
  }
  paused() { const m = this.game.save.data.muted; this.sheet(`<h2>${t('break')}</h2><button class="main" data-do="resume">${t('on')}</button><button class="quiet" data-do="mute">${m ? I.muted : I.sound}${t(m ? 'soundOff' : 'soundOn')}</button><button class="quiet" data-do="home">${t('home')}</button>`); }
  /** The names on the map, which are also the buttons. */
  labels(spots) {
    // From far away only the island the dragon is on has its name; the others have a small sign. Close up every island has its name.
    const w = this.game.world, d = this.game.save.data; this.$('.isles').innerHTML = t('lands').map((name, i) => { const n = clamp(d.done - i * PER_ISLAND, 0, PER_ISLAND), open = w.isOpen(i), sign = open ? (d.boss?.[i] ? MEDAL : n === PER_ISLAND ? I.check : `${n} / ${PER_ISLAND}`) : '', full = w.close || i === w.at; return `<button data-do="isle" data-n="${i}" class="${open ? '' : 'shut'}" aria-label="${name}"><span class="${full ? '' : 'dot'}">${full ? `${open ? '' : I.lock}${name}<small>${sign}</small>` : open ? (n === PER_ISLAND ? sign : i + 1) : I.lock}</span></button>`; }).join(''); this.zoomed(w.zoom);
    { const open = w.isOpen(SHAPES), full = w.close || w.at === SHAPES; this.$('.isles').insertAdjacentHTML('beforeend', `<button data-do="isle" data-n="${SHAPES}" class="side ${open ? '' : 'shut'}" aria-label="${t('shapeIsland')}"><span class="${full ? '' : 'dot'}">${full ? `${open ? '' : I.lock}${t('shapeIsland')}<small>${t(open ? 'shapeSide' : 'shapeSoon')}</small>` : open ? '◆' : I.lock}</span></button>`); }
    { const open = w.isOpen(CHALLENGE), full = w.close || w.at === CHALLENGE, won = Object.keys(d.challenge?.best ?? {}).length; this.$('.isles').insertAdjacentHTML('beforeend', `<button data-do="isle" data-n="${CHALLENGE}" class="side ${open ? '' : 'shut'}" aria-label="${t('clIsland')}"><span class="${full ? '' : 'dot'}">${full ? `${open ? '' : I.lock}${t('clIsland')}<small>${open ? (won ? `${MEDAL} ${won} / ${LANDS.length}` : t('clSide')) : t('clSoon')}</small>` : open ? '♛' : I.lock}</span></button>`); this.moveLabels(spots); }
  }
  /** Two fingers zoom the map, one finger moves it once it is zoomed in. A drag is never a tap on an island. */
  #mapHands() {
    const box = this.$('.isles'), hands = new Map(); let pinch = null, drag = null;
    const spread = () => { const [a, b] = [...hands.values()]; return [Math.hypot(a[0] - b[0], a[1] - b[1]), (a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; };
    box.addEventListener('pointerdown', (e) => { hands.set(e.pointerId, [e.clientX, e.clientY]); this.dragged = false; if (hands.size === 2) { pinch = { d: spread()[0], z: this.game.world.zoom }; drag = null; this.dragged = true; } else drag = { x: e.clientX, y: e.clientY, at: this.game.world.seaAt(this.game.camera, e.clientX, e.clientY) }; });
    addEventListener('pointermove', (e) => {
      if (!hands.has(e.pointerId)) return; hands.set(e.pointerId, [e.clientX, e.clientY]);
      if (pinch && hands.size === 2) { const [d, x, y] = spread(); this.game.zoomMap(pinch.z * (d / pinch.d), x, y); return; }
      if (drag && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 9) { this.dragged = true; this.game.dragMap(drag.at, e.clientX, e.clientY); }
    });
    const up = (e) => { hands.delete(e.pointerId); if (hands.size < 2) pinch = null; if (!hands.size) { drag = null; setTimeout(() => { this.dragged = false; }, 0); } };
    addEventListener('pointerup', up); addEventListener('pointercancel', up);
    box.addEventListener('wheel', (e) => { e.preventDefault(); this.game.zoomMap(this.game.world.zoom * Math.exp(-e.deltaY * 0.002), e.clientX, e.clientY); }, { passive: false });
  }
  /** Keeps the names on their islands while the map moves. */
  moveLabels(spots) {
    this.$('.isles').querySelectorAll('button').forEach((b, i) => { const { x, y, r, base } = spots[i]; b.style.cssText = `left:${x - r}px;top:${y - r * 0.9}px;width:${r * 2}px;height:${base - y + r * 0.9 + 26}px`; });
    // No name runs off the screen.
    if (this.game.world.zoom > 1) return;
    for (const e of this.$('.isles').querySelectorAll('span')) { e.style.translate = ''; const { left, right } = e.getBoundingClientRect(), by = left < 6 ? 6 - left : Math.min(0, innerWidth - 6 - right); if (by) e.style.translate = `${by}px`; }
  }
  closed() { const p = this.$('.world p'); p.textContent = t('islandLocked'); p.animate?.([{ transform: 'scale(1.12)' }, { transform: 'scale(1)' }], { duration: 300 }); }
  zoomed(z) { this.$('[data-do=zoomIn]').disabled = z >= FAR - 0.01; this.$('[data-do=zoomOut]').disabled = z <= 1; }
  flying(land) { this.$('.world p').textContent = t('flyTo', { land: land === SHAPES ? t('shapeIsland') : land === CHALLENGE ? t('clIsland') : t('lands', {}, land) }); this.$('.world').classList.add('away'); }
  /** Shape Island: one button, and a word on what it is. */
  shapeIsland() { const runs = this.game.save.data.shapes?.runs ?? 0; this.sheet(`<h2>${t('shapeIsland')}</h2><p>${t('shapeAbout')}</p>${runs ? `<p>${t('shapeRuns', { n: runs })}</p>` : ''}<button class="main" data-do="shapes">${t(runs ? 'again' : 'ready')}</button><button class="quiet" data-do="shut">${t('back')}</button>`); }
  /** Challenge Island: what it is, how many medals, and one button. */
  challengeIsland() { const won = Object.keys(this.game.save.data.challenge?.best ?? {}).length; this.sheet(`<h2>${t('clIsland')}</h2><p>${t('clAbout')}</p>${won ? `<p>${t('clMedals', { n: won, all: LANDS.length })}</p>` : ''}<button class="main" data-do="challenge">${t('ready')}</button><button class="quiet" data-do="shut">${t('back')}</button>`); }
  /** One island, with its six stops. */
  island(l) {
    const d = this.game.save.data, open = (i) => d.openAll || i <= d.done;
    const stop = (s, i) => `<li><button data-do="stop" data-n="${i}" ${open(i) ? '' : 'disabled'} class="${i < d.done ? 'was' : ''}"><i>${i < d.done ? I.check : open(i) ? I.play : I.lock}</i><span>${s}<small>${open(i) ? lessonName(LESSONS[i].skill) : t('locked')}</small></span></button></li>`;
    const from = l * PER_ISLAND, next = d.done >= from && d.done < from + PER_ISLAND ? d.done : from;
    this.sheet(`<h2>${t('lands', {}, l)}</h2><button class="main" data-do="stop" data-n="${next}">${t(next > from ? 'go' : d.done > from ? 'again' : 'ready')}</button><ol class="stops">${t('stops').slice(from, from + PER_ISLAND).map((s, i) => stop(s, from + i)).join('')}${this.#more(l)}</ol><button class="quiet" data-do="names">${t('names2')}</button><button class="quiet" data-do="shut">${t('back')}</button>`);
  }
  /** The boss dragon and the side quest of an island, under its stops. */
  #more(l) {
    const d = this.game.save.data, whole = d.openAll || d.done >= (l + 1) * PER_ISLAND, q = d.quests?.[l]?.s, row = (what, sign, title, small) => `<li><button data-do="${what}" data-n="${l}" ${whole ? '' : 'disabled'} class="extra"><i>${sign}</i><span>${title}<small>${small}</small></span></button></li>`;
    return row('boss', d.boss?.[l] ? MEDAL : I.play, t('bossTitle', { boss: BOSSES[l].name }), t(d.boss?.[l] ? 'bossMedal' : whole ? 'bossSub' : 'bossSoon', { n: 5 })) + row('quest', CLOCK, t('quest'), whole ? (q ? t('questTime', { time: t(q < 60 ? 'sec' : 'minSec', { n: q < 60 ? q : q % 60, m: Math.floor(q / 60) }) }) : t('questSub', { n: 8 })) : t('questSoon'));
  }
  /** A small lock: a sum that is easy for a grown-up and out of reach for a young child. */
  parents(again) {
    const a = 13 + Math.floor(Math.random() * 6), b = 6 + Math.floor(Math.random() * 4);
    this.sheet(`<h2>${t('gate')}</h2><p>${t(again ? 'gateNo' : 'gateSub')}</p><form><label for="gate">${a} ${sign('x')} ${b} =</label><input id="gate" type="text" inputmode="numeric" pattern="[0-9]*" maxlength="4" autocomplete="off"><button class="main">${t('ok')}</button></form><button class="quiet" data-do="shut">${t('close')}</button>`);
    this.#form(() => (+document.getElementById('gate').value === a * b ? this.#pastGate() : this.parents(true)));
  }
  report(sure) {
    const g = this.game, d = g.save.data;
    this.sheet(`<h2>${t('pTitle')}${d.player ? `: ${esc(d.player)}` : ''}</h2>${`<section><h3>${t('tWeek')}</h3><div class="week">${weekHtml(g, weekReady(g) ? 1 : null)}</div></section>`}${reportHtml({ history: g.history, learner: g.learner, done: d.done })}<p class="note">${t(g.save.ready.length ? 'stayCopy' : 'stay')}</p>
      ${this.#paperPart()}
      <section><h3>${t('tPay')}</h3><p>${t('payHow')}</p><button class="switch" role="switch" data-do="switch" data-v="reviewPays" aria-checked="${d.reviewPays !== false}"><span>${t('payReview')}</span><i></i></button></section>
      <section><h3>${t('tHelpWait')}</h3><p>${t('helpWaitHow')}</p><div class="limits" role="group" aria-label="${t('tHelpWait')}">${HELP_WAITS.map((n) => `<button data-do="helpWait" data-v="${n}" aria-pressed="${(d.helpWait ?? HELP_WAIT) === n}">${n ? t('helpSec', { n }) : t('helpAtOnce')}</button>`).join('')}</div></section>
      <section><h3>${t('tLimit')}</h3><p>${t('limitHow')}</p><div class="limits" role="group" aria-label="${t('tLimit')}">${LIMITS.map((n) => `<button data-do="limit" data-v="${n}" aria-pressed="${(d.limit ?? 0) === n}">${n ? t('minutes', { n }) : t('noLimit')}</button>`).join('')}</div></section>
      <section><h3>${t('tHide')}</h3><p>${t('hideHow')}</p><button class="switch" role="switch" data-do="switch" data-v="hideAnswers" aria-checked="${d.hideAnswers === true}"><span>${t('hideOn')}</span><i></i></button></section>
      <section><h3>${t('wayLine')}</h3><p>${t('lineHow')}</p><button class="switch" role="switch" data-do="switch" data-v="lineNumbers" aria-checked="${d.lineNumbers !== false}"><span>${t('lineShow')}</span><i></i></button></section>
      ${window.claude?.use ? '' : `<section><h3>${t('tCloud')}</h3><p>${t(cloud.on ? 'cloudOnSub' : 'cloudSub')}</p><button class="stop full" data-do="cloud">${t('cloudGo')}</button></section>`}
      ${window.claude?.use ? '' : `<section><h3>${t('tTogether')}</h3><p>${t(togetherOn() ? 'togOffSub' : 'togAbout')}</p><button class="stop full" data-do="together">${t('tTogether')}</button></section>`}
      ${window.claude?.use ? '' : `<section><h3>${t('tServer')}</h3><p>${t('serverSub', { server: where(cloud.on ? cloud.server : serverAddress()) })}</p><button class="stop full" data-do="server">${t('serverGo')}</button></section>`}
      <section><h3>${t('tMove')}</h3><p>${t('moveSub')}</p><button class="stop full" data-do="move">${t('moveGo')}</button></section>
      ${sure ? `<p><b>${t('resetSure')}</b></p><div class="two"><button class="stop" data-do="erase">${t('resetYes')}</button><button class="stop go" data-do="keep">${t('resetNo')}</button></div>` : `<div class="two"><button class="stop" data-do="unlock" ${d.openAll ? 'disabled' : ''}>${t(d.openAll ? 'unlocked' : 'unlock')}</button><button class="stop" data-do="ask">${t('reset')}</button></div>`}<button class="main" data-do="shut">${t('close')}</button>`);
    this.card.classList.add('wide'); if (d.color) { d.week = mondayKey(g.history.now()); g.save.write(); } if (sure) this.card.scrollTop = this.card.scrollHeight;
    this.card.querySelector('#skill')?.addEventListener('change', (e) => { this.card.querySelector('.trend').innerHTML = trendHtml(g.history, e.target.value); });
  }
  // ---- A worksheet on paper
  #paperPart() {
    const { hard, more } = (this.sheetSums = paperSums(this.game.history, this.game.learner)); const none = !hard.length && !more.length;
    return `<section><h3>${t('tPaper')}</h3><p>${none ? t('paperNone') : `${t('paperHow', { n: PAPER })} ${t('paperMade', { hard: hard.length, more: more.length })}`}</p>${none ? '' : `<div class="two"><button class="stop go" data-do="print">${t('paperPrint')}</button><button class="stop" data-do="paper">${t('paperSave')}</button></div><p class="note" id="paperSaid" role="status"></p>`}</section>`;
  }
  #sheetOfPaper() { const { hard, more } = this.sheetSums, d = this.game.save.data; return paper([...hard, ...more], { name: esc(d.player || d.name || ''), dragon: esc(d.name || '') }); }
  /** Prints the sheet. Where a page is not allowed to print, it is saved as a file instead. */
  #print() {
    document.getElementById('paper')?.remove(); const box = document.createElement('div'); box.id = 'paper'; box.innerHTML = this.#sheetOfPaper(); document.body.append(box); let on = false; addEventListener('beforeprint', () => { on = true; }, { once: true });
    const go = () => { try { print(); } catch { /* not allowed here */ } setTimeout(() => { if (!on) this.#savePaper(); }, 1200); }; Promise.all([...box.querySelectorAll('img')].map((i) => i.decode().catch(() => {}))).then(go);
  }
  async #savePaper() {
    const file = `dragon-island-${t('paperTitle', { name: '' }).trim().split(' ')[0].toLowerCase()}.html`, html = `<!DOCTYPE html><html lang="${language()}"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${t('tPaper')}</title><body>${this.#sheetOfPaper()}</body></html>`, say = (text) => { const p = this.card.querySelector('#paperSaid'); if (p) p.textContent = text; };
    if (await this.#download(file, html, 'text/html')) say(t('paperSaved', { file }));
  }
  /** Saves a file. On claude.ai a page may only do that through its own service; everywhere else a plain link does it. */
  async #download(filename, data, type) {
    if (window.claude?.use) { try { const s = await claude.use('downloads'); if (!s) return false; await s.save({ filename, data }); return true; } catch { return false; } }
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([data], { type })); a.download = filename; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); return true;
  }
  // ---- Moving to another device
  move(message = '') {
    const has = !!this.game.save.data.color;
    this.sheet(`<h2>${t('tMove')}</h2><p class="said" role="status">${message}</p>
      ${has ? `<section><h3>${t('move1')}</h3><p>${t('move1Sub')}</p><div class="two"><button class="stop" data-do="saveFile">${t('saveFile')}</button><button class="stop" data-do="copyText">${t('copyText')}</button></div></section>` : ''}
      <section><h3>${t(has ? 'move2' : 'moveIn')}</h3><p>${t(has ? 'move2Sub' : 'moveInSub')}</p><button class="stop full" data-do="pickFile">${t('pickFile')}</button><input id="file" type="file" accept=".txt,text/plain" hidden><label for="code">${t('orPaste')}</label><textarea id="code" rows="3" spellcheck="false" autocapitalize="off" autocomplete="off"></textarea><button class="stop full" data-do="readText">${t('readText')}</button></section>
      ${this.game.save.before?.color ? `<button class="quiet" data-do="undo">${t('undo')}</button>` : ''}<button class="main" data-do="shut">${t('close')}</button>`);
    this.card.classList.add('wide');
    this.card.querySelector('#file').addEventListener('change', async (e) => { const f = e.target.files[0]; if (!f) return; let s = ''; try { if (f.size < 5e6) s = await f.text(); } catch { /* shown as unreadable below */ } this.#check(s); });
  }
  // ---- Progress kept online (src/cloud.js, docs/server-plan.md section 3)
  /** After the grown-up sum: the screen that was asked for, or the report. */
  #pastGate() { const next = this.afterGate; this.afterGate = null; if (next === 'cloud') this.cloud(); else if (next === 'together') this.together(); else this.report(); }
  // ---- Playing together (src/together.js)
  /** A link with #room=... was opened. It is taken out of the address bar; then the child goes to the camp, if a parent turned playing together on. */
  #roomLink(text, server = SERVER) {
    try { history.replaceState(null, '', location.pathname + location.search); } catch { /* not allowed here */ }
    const code = readRoomCode(text); if (!code || window.claude?.use) return; this.pendingRoom = code; this.pendingServer = server;
    // A room on another server than this device's: a grown-up sees the address and decides, because a stranger's server sees the IP address.
    if (server !== serverAddress()) { this.afterGate = 'together'; this.parents(); return; }
    if (!togetherOn()) { this.afterGate = 'together'; this.sheet(`<h2>${t('tTogether')}</h2><p>${t('togAsk')}</p><button class="main" data-do="parents">${t('parents')}</button><button class="quiet" data-do="shut">${t('close')}</button>`); return; }
    this.game.together.join(code, server).then(() => { this.pendingRoom = this.pendingServer = null; this.game.playTogether(); }, (e) => this.roomClosed(e?.why ?? 'offline'));
  }
  /** The parents' page for playing together: turn it on, make or join a room, see who is in it. */
  async together(message = '') {
    await cloud.load(); const g = this.game, T = g.together, d = g.save.data, say = `<p class="said" role="status">${esc(message)}</p>`; let body;
    if (!togetherOn()) body = `<p>${t('togAbout')}</p><button class="stop full go" data-do="togOn">${t('togTurnOn')}</button>`;
    else if (T.on) {
      const link = roomLink(T.code, T.server);
      body = `<section><h3>${t('togRoom')}</h3><p class="sid">${esc(groups(T.code))}</p><div class="qr">${qrSvg(link)}</div><p>${t('togShare')}</p><button class="stop full" data-do="togCopy" data-v="${esc(link)}">${t('togCopy')}</button></section>
        <section><h3>${t('togPlayers')}</h3><ul class="devs">${T.people.map((p) => `<li><span>${esc(p.name || '…')}${p.me ? ` (${t('campYou')})` : ''}</span>${T.isHost && !p.me ? `<button class="quiet" data-do="togRemove" data-n="${+p.slot}">${t('togRemove')}</button>` : ''}</li>`).join('')}</ul></section>
        <button class="stop full go" data-do="togCamp">${t('togCamp')}</button><button class="stop full" data-do="togLeave">${t('togLeave')}</button>`;
    } else {
      const away = this.pendingRoom && this.pendingServer && this.pendingServer !== serverAddress();
      body = `<p>${t('togOffSub')} ${t('serverSub', { server: where(serverAddress()) })}</p>
        ${away ? `<section><h3>${t('togJoin')}</h3><p class="sid">${esc(groups(this.pendingRoom))}</p><p><b>${t('linkServer', { server: where(this.pendingServer) })}</b></p><div class="two"><button class="stop go" data-do="linkRoom">${t('linkRoom')}</button><button class="stop" data-do="linkNo">${t('linkNo')}</button></div></section>` : ''}
        <section><h3>${t('togHost')}</h3>${cloud.hasPass ? `<button class="stop full go" data-do="togHost">${t('togHost')}</button>` : `<p>${t('togHostHow')}</p><form data-f="invite">${codeField('invite', t('cInvite'))}<button class="stop full">${t('cUseKey')}</button></form>`}</section>
        <section><h3>${t('togJoin')}</h3><p>${t('togJoinHow')}</p><form data-f="join">${codeField('room', t('togCode'), this.pendingRoom && !away ? groups(this.pendingRoom) : '')}<button class="stop full">${t('togJoinGo')}</button></form></section>
        <section><h3>${t('tPay')}</h3><p>${t('togPayHow')}</p><button class="switch" role="switch" data-do="togPays" aria-checked="${d.togetherPays !== false}"><span>${t('togPay')}</span><i></i></button></section>
        <button class="stop full" data-do="togOff">${t('togOff')}</button>`;
    }
    this.sheet(`<h2>${t('tTogether')}</h2>${say}${body}<button class="main" data-do="shut">${t('close')}</button>`); this.card.classList.add('wide');
    for (const f of this.card.querySelectorAll('form[data-f]')) f.addEventListener('submit', (e) => {
      e.preventDefault(); document.activeElement?.blur(); g.sound.start(); g.sound.tap(); const v = (id) => f.querySelector(`#${id}`)?.value.trim() ?? '';
      if (f.dataset.f === 'invite') this.#roomTry(async () => { await cloud.redeem(v('invite')); this.together(); });
      else this.#roomTry(async () => { await T.join(v('room')); this.pendingRoom = this.pendingServer = null; this.shut(); g.playTogether(); });
    });
  }
  async #roomTry(step) {
    const buttons = [...this.card.querySelectorAll('button')]; buttons.forEach((b) => { b.disabled = true; }); this.#cloudSaid(t('cWorking'));
    try { await step(); } catch (e) { if (!e?.why) console.warn(e); this.#cloudSaid(e?.why && !t('roomBye', {}, e.why) && t('cErr', {}, e.why) ? t('cErr', {}, e.why) : bye(e?.why)); } finally { buttons.forEach((b) => { b.disabled = false; }); }
  }
  async #copyRoom(link) { let ok = false; try { await navigator.clipboard.writeText(link); ok = true; } catch { /* not allowed here */ } this.#cloudSaid(ok ? t('togCopied') : link); }
  /** Who is in the camp, what the camp waits for, and the buttons for the leader and the host. */
  crew() {
    const g = this.game, T = g.together; if (!T.on) return; const people = T.people, friends = people.length - 1, plan = T.plan, mine = Math.floor(g.save.data.done / PER_ISLAND);
    if (this.$('.camp').classList.contains('on')) {
      const leader = people.find((p) => p.slot === T.room.leader); this.$('.camp h2').textContent = t('camp');
      this.$('.camp header p').textContent = plan.phase === 'trip' && plan.land > mine ? t('campLate') : !friends ? t('campWait') : T.leading ? t('campPick') : t('campPicks', { name: leader?.name ?? '' });
      this.$('.crew').innerHTML = people.map((p) => `<li class="${p.asleep ? 'asleep' : ''}">${esc(p.name || '…')}${p.me ? ` <small>(${t('campYou')})</small>` : ''}${p.old ? ` <small>${t('roomBye', {}, 'old')}</small>` : ''}</li>`).join('');
      const pick = this.$('[data-do=tripPick]'); pick.textContent = t('campPickBtn'); pick.hidden = !T.leading || !friends || plan.phase === 'trip';
      const open = this.$('[data-do=campOpen]'); open.textContent = t('campOpen'); open.hidden = !(T.isHost && T.locked); this.$('[data-do=campLeave]').textContent = t('campLeave');
    }
    const w = this.$('.stickers.waiting'); if (!w.children.length) w.innerHTML = this.$('.camp .stickers').innerHTML; w.hidden = !(g.trip && (T.me.doing === 'wait' || (plan.phase === 'boss' && plan.turn !== T.slot)));
  }
  campGap() { const a = this.$('.camp header').getBoundingClientRect().bottom + 4, b = this.$('.camp .depart').getBoundingClientRect().top - 6; return [a, Math.max(a + 80, b)]; }
  /** Name tags over the dragons, with dots for how far along the stop each one is (plan 4.3). */
  tags(list) {
    const box = this.$('.tags'), T = this.game.together, seen = new Set(), people = list.length ? T.people : [], trip = !!this.game.trip;
    for (const { slot, x, y } of list) {
      seen.add(String(slot)); let el = box.querySelector(`[data-slot="${slot}"]`);
      if (!el) { el = document.createElement('div'); el.className = 'tag'; el.dataset.slot = slot; el.innerHTML = '<b></b><i></i><span class="pop"></span>'; box.append(el); }
      const p = people.find((q) => q.slot === slot), dots = trip && T.plan.phase === 'trip' && (p?.doing === 'stop' || p?.waiting) ? (p.waiting ? '✓' : '●'.repeat(clamp(p.sums, 0, 8)) + '○'.repeat(8 - clamp(p.sums, 0, 8))) : '', key = `${p?.name}|${dots}|${p?.asleep}`;
      if (el.dataset.k !== key) { el.dataset.k = key; el.querySelector('b').textContent = `${p?.asleep ? '💤 ' : ''}${p?.name ?? ''}`; el.querySelector('i').textContent = dots; el.classList.toggle('mine', !!p?.me); }
      el.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px) translate(-50%, -100%)`;
    }
    for (const el of [...box.children]) if (!seen.has(el.dataset.slot)) el.remove();
  }
  // ---- Ask a friend and the boss together
  /** The sum as it is shown, when it is only numbers and signs; empty for pictures, clocks and stories, which can't be sent. */
  sumText(q) { if (q.pic || q.op === 't' || q.tale !== undefined || q.which || q.form === 'match') return ''; const s = this.$('.ask .sum b').textContent.replace(/\s+/g, ' ').trim(); return sumOk(s) ? s : ''; }
  choicesNow() { return [...this.root.querySelectorAll('.ask .answers button[data-n]')].map((b) => +b.dataset.n).filter((n) => Number.isSafeInteger(n) && n >= 0); }
  friendButton(on) { const b = this.$('.friend'); b.textContent = t('friendAsk'); b.hidden = !on; }
  /** A friend asks this child: the same choices, and "I don't know". */
  friendPrompt(name, sum, choices) {
    return this.choose(`<h2>${t('friendAsks', { name: esc(name) })}</h2><p class="sid">${esc(sum)}</p><div class="answers friendly">${choices.map((n) => `<button data-do="pick" data-v="${+n}">${+n}</button>`).join('')}</div><button class="quiet" data-do="pick" data-v="">${t('friendNo')}</button>`);
  }
  /** Someone else's turn with the boss: whose turn, the question, and the right answer once it is found. */
  watch(w) {
    const box = this.$('.watch'); box.hidden = !w; if (!w) return;
    box.querySelector('p').textContent = Number.isInteger(w.answer) ? t('bossGot', { name: w.name }) : w.sum ? t('bossTurn', { name: w.name }) : t('bossThinks', { name: w.name });
    box.querySelector('b').textContent = w.sum && Number.isInteger(w.answer) && w.answer >= 0 ? w.sum.replace('?', String(w.answer)) : w.sum;
    box.querySelector('.answers').innerHTML = w.choices.map((n) => `<button disabled class="${n === w.answer ? 'right' : ''}">${+n}</button>`).join('');
  }
  /** A friend's sticker pops up over their dragon. */
  sticker(slot, emoji) { const pop = this.$(`.tags [data-slot="${slot}"] .pop`); if (!pop) return; pop.textContent = emoji; pop.classList.remove('on'); void pop.offsetWidth; pop.classList.add('on'); }
  /** The map, for the leader to pick the island of the trip. */
  picking() { this.$('.world h2').textContent = t('pickTitle'); this.$('.world p').textContent = t('pickSub'); this.$('.world .main').textContent = t('back'); }
  roomClosed(why) { if (why === 'left') return; this.sheet(`<h2>${t('camp')}</h2><p>${bye(why)}</p><button class="main" data-do="shut">${t('ok')}</button>`); }

  /** A link with #sync=... was opened: it is read, taken out of the address bar and history, and the parents' sum comes first. */
  /** The link may name another server (src/address.js); then the online copy page asks before using it. */
  openLink() {
    const link = readLink(location.hash); if (!link) return; if (link.kind === 'room') return this.#roomLink(link.code, link.server);
    try { history.replaceState(null, '', location.pathname + location.search); } catch { /* not allowed here */ }
    const code = readCode(link.code); if (!code || window.claude?.use) return; this.pendingSync = groups(code); this.pendingServer = link.server; this.afterGate = 'cloud'; this.parents();
  }
  /** The parents' page for the server: the usual one, or a family's own. */
  async serverPage(message = '') {
    await cloud.load(); const now = cloud.server, own = now !== SERVER;
    const form = cloud.on ? `<p><b>${t('serverSyncing', { server: where(now) })}</b></p>`
      : `${cloud.hasPass ? `<p>${t('serverPass', { server: where(now) })}</p>` : ''}<form data-f="server"><label for="srv">${t('serverField')}</label><input id="srv" type="text" inputmode="url" maxlength="200" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="go" placeholder="https://dragons.example.org" value="${own ? esc(now) : ''}"><button class="stop full go">${t('serverUse')}</button></form>${own ? `<button class="stop full" data-do="serverUsual">${t('serverUsual')}</button>` : ''}`;
    this.sheet(`<h2>${t('tServer')}</h2><p class="said" role="status">${esc(message)}</p><p>${t('serverSub', { server: where(now) })}</p><p>${t('serverHow')}</p>${form}<button class="main" data-do="shut">${t('close')}</button>`); this.card.classList.add('wide');
    this.card.querySelector('form')?.addEventListener('submit', (e) => { e.preventDefault(); document.activeElement?.blur(); this.game.sound.start(); this.game.sound.tap(); this.#useServer(this.card.querySelector('#srv').value); });
  }
  /** Checks that the server answers and lets this page in, then uses it on this device. */
  async #useServer(text) {
    const s = cleanServer(text); if (!s) { this.#cloudSaid(t('serverBad')); return; }
    const buttons = [...this.card.querySelectorAll('button')]; buttons.forEach((b) => { b.disabled = true; }); this.#cloudSaid(t('cWorking'));
    try {
      if (s !== SERVER && !(await serverAnswers(s))) { this.#cloudSaid(t('serverNo', { page: esc(location.origin) })); return; }
      await cloud.useServer(s); this.serverPage(t('serverNow', { server: shownServer(s) }));
    } catch (e) { this.#cloudSaid(this.#cloudError(e)); } finally { buttons.forEach((b) => { b.disabled = false; }); }
  }
  async cloud(message = '', sure = false) {
    await cloud.load(); const own = cloud.server !== SERVER, server = where(cloud.server);
    const say = `<p class="said" role="status">${esc(message)}</p>`, privacy = `<details class="privacy"><summary>${t('cPrivacy')}</summary><p class="note">${own ? t('cPrivacyOwn', { server }) : t('cPrivacyText')}</p></details>`;
    const away = !cloud.on && this.pendingSync && this.pendingServer && this.pendingServer !== cloud.server;
    if (away) {
      this.sheet(`<h2>${t('tCloud')}</h2>${say}<section><h3>${t('cJoin')}</h3><p><b>${t('linkServer', { server: where(this.pendingServer) })}</b></p>${cloud.hasPass ? `<p>${t('serverPass', { server })}</p>` : ''}<div class="two"><button class="stop go" data-do="linkSync">${t('linkSync')}</button><button class="stop" data-do="linkSyncNo">${t('linkNo')}</button></div></section>${privacy}<button class="main" data-do="shut">${t('close')}</button>`);
    } else if (!cloud.on) {
      this.sheet(`<h2>${t('tCloud')}</h2>${say}<p>${t('cAbout')}</p>
        <section><h3>${t('cStart')}</h3>${cloud.hasPass ? `<p>${t('cPinHow')}</p><form data-f="start">${pinField('pin1', t('cPin'))}${pinField('pin2', t('cPin2'))}<button class="stop full go">${t('cTurnOn')}</button></form>` : `<p>${own ? t('cInviteOwn', { server }) : t('cInviteHow')}</p><form data-f="invite">${codeField('invite', t('cInvite'))}<button class="stop full">${t('cUseKey')}</button></form>`}</section>
        <section><h3>${t('cJoin')}</h3><p>${t('cJoinHow')}</p><form data-f="join">${codeField('sid', t('cSyncId'), this.pendingSync ?? '')}${pinField('jpin', t('cPin'))}<button class="stop full">${t('cLoad')}</button></form></section>
        ${privacy}<button class="main" data-do="shut">${t('close')}</button>`);
    } else {
      this.sheet(`<h2>${t('tCloud')}</h2>${say}<p>${t('cOn')}</p>
        ${cloud.problem === 'rekeyed' ? `<section><h3>${t('cNewPin')}</h3><p>${t('cNewPinHow')}</p><form data-f="newpin">${pinField('npin', t('cNewPin'))}<button class="stop full go">${t('ok')}</button></form></section>` : ''}
        <section><h3>${t('cIdTitle')}</h3><p>${t('cShowHow')}</p><form data-f="show">${pinField('spin', t('cPin'))}<button class="stop full">${t('cShow')}</button></form></section>
        <section><h3>${t('cDevices')}</h3><p>${t('cDevicesHow')}</p><ul class="devs"></ul><button class="stop full" data-do="cloudDevices">${t('cDevicesShow')}</button></section>
        <section><h3>${t('cChange')}</h3><p>${t('cChangeHow')}</p><form data-f="change">${pinField('opin', t('cOldPin'))}${pinField('pin1', t('cNewPin'))}${pinField('pin2', t('cPin2'))}<button class="stop full">${t('cChangeGo')}</button></form></section>
        <section><h3>${t('cStop')}</h3><p>${t('cForgetSub')}</p>${sure ? `<p><b>${t('cRemoveSure')}</b></p><div class="two"><button class="stop" data-do="cloudRemoveYes">${t('cRemoveYes')}</button><button class="stop go" data-do="cloudBack">${t('swapNo')}</button></div>` : `<div class="two"><button class="stop" data-do="cloudForget">${t('cForget')}</button><button class="stop" data-do="cloudRemove">${t('cRemove')}</button></div>`}</section>
        ${privacy}<button class="main" data-do="shut">${t('close')}</button>`);
    }
    this.card.classList.add('wide'); if (sure) this.card.scrollTop = this.card.scrollHeight;
    for (const f of this.card.querySelectorAll('form[data-f]')) f.addEventListener('submit', (e) => { e.preventDefault(); document.activeElement?.blur(); this.game.sound.start(); this.game.sound.tap(); this.#cloudForm(f.dataset.f, f); });
  }
  #cloudSaid(text) { const p = this.card.querySelector('.said'); if (p) { p.textContent = text; this.card.scrollTop = 0; } }
  #cloudError(e) { const why = e?.why ?? 'server'; return why === 'locked' ? t('cErr', { n: Math.max(1, Math.ceil((e.wait ?? 60) / 60)) }, 'locked') : t('cErr', {}, why) ?? t('cErr', {}, 'server'); }
  /** Runs a step against the server with the buttons off, and says what went wrong, if anything. */
  async #cloudTry(step, form) {
    const buttons = [...this.card.querySelectorAll('button')]; buttons.forEach((b) => { b.disabled = true; }); this.#cloudSaid(t('cWorking'));
    try { await step(); } catch (e) { if (!e?.why) console.warn(e); this.#cloudSaid(this.#cloudError(e)); form?.querySelector('input[type=password]')?.focus(); } finally { buttons.forEach((b) => { b.disabled = false; }); }
  }
  #cloudForm(kind, form) {
    const v = (id) => form.querySelector(`#${id}`)?.value.trim() ?? '', d = this.game.save, newPin = () => { if (v('pin1') !== v('pin2')) throw Object.assign(new Error(), { why: 'differ' }); if (!pinOk(v('pin1'))) throw Object.assign(new Error(), { why: 'shortPin' }); return v('pin1'); };
    const steps = {
      invite: async () => { await cloud.redeem(v('invite')); this.cloud(); },
      start: async () => { const id = await cloud.start(newPin(), d.data); if (!d.ready.includes(serverStore)) d.ready.push(serverStore); this.#showId(id); },
      join: async () => { const player = await cloud.join(v('sid'), v('jpin')); this.pendingSync = this.pendingServer = null; if (player?.version === 1) this.#compare(player, 'swapAsk', 'cloudCancel'); else { await cloud.forget(); throw Object.assign(new Error(), { why: 'broken' }); } },
      show: async () => { const id = await cloud.syncId(v('spin')); if (!id) throw Object.assign(new Error(), { why: 'pin' }); this.#showId(id); },
      change: async () => { const pin = newPin(); await cloud.changePin(v('opin'), pin, d.data); this.cloud(t('cChanged')); },
      newpin: async () => { const far = await cloud.newPin(v('npin')); cloud.problem = null; if (!d.ready.includes(serverStore)) d.ready.push(serverStore); if ((far?.updated ?? 0) > (d.data.updated ?? 0)) this.#compare(far, 'swapAsk', 'cloudBack'); else { d.write(); this.cloud(); } },
    };
    this.#cloudTry(steps[kind], form);
  }
  /** The Sync ID, with its QR code and link. The code is after # in the link, so it never reaches a server. */
  #showId(id) {
    const link = cloud.link(id);
    this.sheet(`<h2>${t('cIdTitle')}</h2><p class="said" role="status"></p><p class="sid">${esc(id)}</p><div class="qr">${qrSvg(link)}</div><p>${t('cIdSub')}</p><button class="stop full" data-do="cloudLink" data-v="${esc(link)}">${t('cCopyLink')}</button><button class="main" data-do="cloudBack">${t('cWrote')}</button>`);
  }
  async #copyLink(link) { let ok = false; try { await navigator.clipboard.writeText(link); ok = true; } catch { /* not allowed here */ } this.#cloudSaid(ok ? t('cLinkCopied') : link); }
  async #devices() {
    await this.#cloudTry(async () => {
      const list = await cloud.devices(), day = (n) => new Date(n * 864e5).toLocaleDateString({ en: 'en-GB', nl: 'nl-NL', de: 'de-DE' }[language()], { day: 'numeric', month: 'long', year: 'numeric' });
      this.card.querySelector('.devs').innerHTML = list.map((x) => `<li><span>${t('cDevice', { n: +x.n, day: day(+x.addedDay) })}</span><button class="quiet" data-do="cloudDrop" data-n="${+x.n}">${t('cRemoveDev')}</button></li>`).join(''); this.#cloudSaid('');
    });
  }
  #unsync() { const r = this.game.save.ready, i = r.indexOf(serverStore); if (i >= 0) r.splice(i, 1); }
  #tell(text) { const p = this.card.querySelector('.said'); if (!p) return; p.textContent = text; this.card.scrollTop = 0; }
  async #saveFile() {
    const date = new Date(), day = [date.getFullYear(), date.getMonth() + 1, date.getDate()].map((n) => String(n).padStart(2, '0')).join('-'), file = `dragon-island-${day}.txt`;
    if (await this.#download(file, pack(this.game.save.data), 'text/plain')) this.#tell(t('savedFile', { file })); else this.#copyText();
  }
  async #copyText() {
    const text = pack(this.game.save.data); let ok = false; try { await navigator.clipboard.writeText(text); ok = true; } catch { /* not allowed here: try the old way */ }
    const box = this.card.querySelector('#code'); if (!box) return; if (!ok) { box.value = text; box.select(); try { ok = document.execCommand('copy'); } catch { /* the text stays selected */ } if (ok) box.value = ''; }
    this.#tell(t(ok ? 'copied' : 'copySelf'));
  }
  #check(input) { const { player, error } = unpack(input); if (error) this.#tell(t(error === 'newer' ? 'moveNewer' : 'moveBad')); else this.#compare(player, 'swapAsk'); }
  #who(d) { const at = d.updated ? new Date(d.updated).toLocaleString({ en: 'en-GB', nl: 'nl-NL', de: 'de-DE' }[language()], { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }) : ''; return `<b>${esc([d.player, d.name].filter(Boolean).join(' + ') || t('noName'))}</b><br>${t('whoStops', { n: d.done, all: LESSONS.length })}, ${purse({ spent: 0, ...d })} ${CHARMS[d.wears?.charm] ?? HEART}${at ? `<br><small>${t('lastPlay', { at })}</small>` : ''}`; }
  /** Shows both players next to each other. Only the button here replaces anything. */
  #compare(player, ask, cancel = 'move') {
    const d = this.game.save.data; this.incoming = player;
    this.sheet(`<h2>${t(ask)}</h2><div class="both"><div><h3>${t('nowHere')}</h3><p>${d.color ? this.#who(d) : t('nobody')}</p></div><div class="in"><h3>${t('comesIn')}</h3><p>${this.#who(player)}</p></div></div>${d.color ? `<p class="note">${t('swapSub')}</p>` : ''}<button class="main" data-do="swap">${t(d.color ? 'swapYes' : 'swapIn')}</button><button class="quiet" data-do="${cancel}">${t('swapNo')}</button>`, false);
  }
  confetti() { const c = ['#f2385a', '#f0602a', '#ffd54a', '#1f93b2', '#63b52f', '#fff4d8']; this.$('.confetti').innerHTML = Array.from({ length: 70 }, (_, i) => `<i style="left:${Math.random() * 100}%;background:${c[i % 6]};animation-duration:${2.2 + Math.random() * 2}s;animation-delay:${Math.random() * 0.9}s"></i>`).join(''); }
}

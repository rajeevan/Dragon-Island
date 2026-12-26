// Reads aloud with the voices of the browser or the device. Phones have their own ways of staying silent, so this checks that a voice really starts.
const REGION = { en: 'en-GB', nl: 'nl-NL', de: 'de-DE' }, THREE = { en: 'eng', nl: 'nld', de: 'deu' };
const tag = (v) => v.lang.replace(/_/g, '-').toLowerCase(); // Android writes nl_NL, and Firefox there nld-NLD

/** The best voice for a language, or null: the right country first, and one on the device before one that needs the internet. */
export function pickVoice(voices, lang) {
  const score = (v) => (tag(v) === REGION[lang].toLowerCase() ? 4 : 0) + (v.localService ? 2 : 0) + (v.default ? 1 : 0);
  return voices.filter((v) => [lang, THREE[lang]].includes(tag(v).split('-')[0])).sort((a, b) => score(b) - score(a))[0] ?? null;
}

export class Speech {
  constructor(synth = globalThis.speechSynthesis, Line = globalThis.SpeechSynthesisUtterance) {
    this.synth = Line ? synth : null; this.Line = Line; this.run = 0; this.state = () => {};
    this.synth?.getVoices(); // the list is loaded after the first question for it
  }
  /** `state` hears 'wait' at once, 'on' when the voice starts, 'off' at the end, and 'failed' when nothing can be heard. */
  say(text, lang, state = () => {}) {
    this.stop(); const my = this.run, { synth } = this; this.state = state; state('wait'); if (!synth) { this.#end('failed'); return; }
    const attempt = (left) => {
      if (my !== this.run) return; let on = false, over = false; const u = (this.line = new this.Line(text)); // kept, because browsers drop a line that nobody holds
      const voice = pickVoice(synth.getVoices(), lang); if (voice) u.voice = voice; u.lang = REGION[lang]; u.rate = 0.85;
      const again = () => { if (over || on || my !== this.run) return; over = true; if (!left) { this.#end('failed'); return; } synth.cancel(); this.timer = setTimeout(() => attempt(left - 1), 150); };
      u.onstart = () => { if (my !== this.run || over) return; on = true; clearTimeout(this.timer); state('on'); };
      u.onend = () => { if (my === this.run && !over) this.#end('off'); }; u.onerror = () => { if (on) u.onend(); else { clearTimeout(this.timer); again(); } };
      synth.resume(); synth.speak(u); clearTimeout(this.timer); this.timer = setTimeout(again, left ? 2500 : 6000);
    };
    // Some phones drop a line that comes right after a stop. The first one must start inside the tap itself.
    if (this.stopped) { this.stopped = false; this.timer = setTimeout(() => attempt(1), 120); } else attempt(1);
  }
  #end(what) { this.run++; clearTimeout(this.timer); const tell = this.state; this.state = () => {}; tell(what); }
  /** Only stops what is there: a stop without need silences the next line on some phones. */
  stop() { if (this.synth && (this.synth.speaking || this.synth.pending)) { this.synth.cancel(); this.stopped = true; } this.#end('off'); }
}

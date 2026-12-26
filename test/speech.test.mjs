import assert from 'node:assert/strict';
import { Speech, pickVoice } from '../src/speech.js';
const v = (lang, localService = false) => ({ lang, localService });
assert.equal(pickVoice([v('en_US'), v('nl_BE'), v('nl_NL')], 'nl').lang, 'nl_NL'); assert.equal(pickVoice([v('eng-USA-f000'), v('deu-DEU-f000')], 'de').lang, 'deu-DEU-f000');
assert.equal(pickVoice([v('en-US')], 'nl'), null); assert.equal(pickVoice([v('de-DE'), v('de-DE', true)], 'de').localService, true);
/** A phone: `drops` lines are lost without a word. */
const phone = (drops) => ({ said: [], cancels: 0, speaking: false, pending: false, getVoices: () => [v('nl_NL')], resume() {}, cancel() { this.cancels++; this.speaking = false; }, speak(u) { this.said.push(u); if (drops-- > 0) return; this.speaking = true; queueMicrotask(() => u.onstart()); } });
class Line { constructor(text) { this.text = text; } }
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
{ const p = phone(0), s = new Speech(p, Line), log = []; s.say('48 plus 12', 'nl', (x) => log.push(x));
  assert.equal(p.said.length, 1, 'starts inside the tap'); assert.equal(p.cancels, 0, 'no needless stop'); assert.equal(p.said[0].voice.lang, 'nl_NL'); await wait(5); assert.deepEqual(log, ['wait', 'on']);
  const second = []; s.say('8 plus 5', 'nl', (x) => second.push(x)); assert.deepEqual(log, ['wait', 'on', 'off']); await wait(200); assert.equal(p.said.length, 2); p.speaking = false; p.said[1].onend(); assert.deepEqual(second, ['wait', 'on', 'off']); }
{ const p = phone(1), s = new Speech(p, Line), log = []; s.say('x', 'nl', (x) => log.push(x)); await wait(2750); assert.deepEqual(log, ['wait', 'on'], 'a lost line is said again'); s.stop(); }
{ const p = phone(9), s = new Speech(p, Line), log = []; s.say('x', 'nl', (x) => log.push(x)); p.said[0].onerror({}); await wait(180); p.said[1].onerror({}); assert.deepEqual(log, ['wait', 'failed']); }
{ const log = []; new Speech(undefined, undefined).say('x', 'nl', (x) => log.push(x)); assert.deepEqual(log, ['wait', 'failed']); }
console.log('reading aloud: all checks passed');

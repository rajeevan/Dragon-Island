// Which server the online copy and playing together use (docs/server-plan.md, section 6.5). Usually Dragon Island's own.
// A family that runs its own server types its address in the parents' area. Links to a room or a Sync ID carry the address
// when it isn't the usual one, so a friend or a second device reaches the same server.
export const SERVER = 'https://dragons.rajeevan.dev';
const KEY = 'dragon-island-server';
const local = () => { try { return globalThis.localStorage ?? null; } catch { return null; } };
const HERE = ['localhost', '127.0.0.1', '[::1]'];

/** A server address as the game uses it: https, no user name, query or #, and no / at the end. Plain http only for a test
 *  server on this computer, because a page on https can't reach anything else over http. Null when it can't be an address. */
export function cleanServer(text) {
  let s = String(text ?? '').trim(); if (!s || s.length > 200) return null;
  if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(s)) s = `https://${s}`;
  let u; try { u = new URL(s); } catch { return null; }
  const here = HERE.includes(u.hostname);
  if (!(u.protocol === 'https:' || (u.protocol === 'http:' && here))) return null;
  if (u.username || u.password || u.search || u.hash || (!here && !u.hostname.includes('.'))) return null;
  return `${u.origin}${u.pathname.replace(/\/+$/, '')}`;
}
/** The address this device uses. */
export const serverAddress = () => cleanServer(local()?.getItem(KEY)) ?? SERVER;
/** Keeps an address for this device; the usual one, or one that can't be an address, is kept as nothing. Returns what is used now. */
export function setServerAddress(text) { const c = cleanServer(text), l = local(); if (!c || c === SERVER) l?.removeItem(KEY); else l?.setItem(KEY, c); return c ?? SERVER; }
/** An address as a parent reads it, without https://. */
export const shownServer = (s = serverAddress()) => s.replace(/^https:\/\//, '');
/** What a link adds after its code, only for another server than the usual one. */
export const serverPart = (s) => (s && s !== SERVER ? `&server=${encodeURIComponent(s)}` : '');
/** Reads a link's part after #: `room=CODE` or `sync=CODE`, with `&server=...` when it isn't the usual server. Null when it isn't one. */
export function readLink(hash) {
  const m = /^#(room|sync)=([0-9A-Za-z-]{12,30})(?:&server=([^&#]{1,600}))?$/.exec(hash ?? ''); if (!m) return null;
  let server = SERVER; if (m[3]) { try { server = cleanServer(decodeURIComponent(m[3])); } catch { server = null; } }
  return server ? { kind: m[1], code: m[2], server } : null;
}
/** Whether a server answers and lets this page in: its health check, which only passes here when its ORIGINS allow this page. */
export async function serverAnswers(s, http = (...a) => fetch(...a)) {
  const stop = typeof AbortController === 'function' ? new AbortController() : null, timer = setTimeout(() => stop?.abort(), 8000);
  try { const res = await http(`${s}/v1/health`, { cache: 'no-store', credentials: 'omit', signal: stop?.signal }); return res.ok && (await res.text()).trim() === 'ok'; } catch { return false; } finally { clearTimeout(timer); }
}

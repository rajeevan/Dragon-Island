// The locks for progress kept online (docs/server-plan.md, section 3). Everything here runs on the device with WebCrypto:
// the server only ever gets the record id, the auth key and the locked blob, and can read none of the progress.
const enc = new TextEncoder();
const subtle = () => globalThis.crypto.subtle;

/** Crockford base32: no I, L, O or U, so a code is easy to read and type. */
const ABC = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
export const SYNC_LENGTH = 20;
export const PIN_MIN = 6;
/** `n` random characters, 5 bits each. */
export function code(n) { const r = crypto.getRandomValues(new Uint8Array(n)); return Array.from(r, (x) => ABC[x & 31]).join(''); }
/** Reads a code as a person might type it: any case, with dashes or spaces, I or L for 1 and O for 0. Null when it can't be one. */
export function readCode(text, length = SYNC_LENGTH) {
  const s = String(text ?? '').toUpperCase().replace(/[\s-]/g, '').replace(/[IL]/g, '1').replace(/O/g, '0');
  return s.length === length && [...s].every((c) => ABC.includes(c)) ? s : null;
}
/** `K7QMX2PA...` → `K7QM-X2PA-...` */
export const groups = (s) => s.match(/.{1,4}/g).join('-');
export const pinOk = (pin) => /^\d+$/.test(pin) && pin.length >= PIN_MIN && pin.length <= 12;

export const b64 = (bytes) => btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
export const unb64 = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
export const random = (n = 32) => crypto.getRandomValues(new Uint8Array(n));
export const sha256 = async (bytes) => new Uint8Array(await subtle().digest('SHA-256', bytes));

/** The record id the server sees: a hash of the Sync ID, cut to 16 bytes. */
export async function recordId(syncId) { return (await sha256(enc.encode(`dragon-island/rid/v1${syncId}`))).slice(0, 16); }

/** From the Sync ID and the PIN: the record id, the key that locks the progress (it can't be read back out), and the key the server checks. */
export async function keys(syncId, pin, rounds = 600_000) {
  const rid = await recordId(syncId), base = await subtle().importKey('raw', enc.encode(`${syncId}:${pin}`), 'PBKDF2', false, ['deriveBits']);
  const master = await subtle().deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode(`dragon-island/sync/v1/${b64(rid)}`), iterations: rounds }, base, 256);
  const hkdf = await subtle().importKey('raw', master, 'HKDF', false, ['deriveKey', 'deriveBits']), info = (s) => ({ name: 'HKDF', hash: 'SHA-256', salt: new Uint8Array(0), info: enc.encode(s) });
  const encKey = await subtle().deriveKey(info('enc'), hkdf, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  const authKey = new Uint8Array(await subtle().deriveBits(info('auth'), hkdf, 256));
  return { rid: b64(rid), encKey, authKey: b64(authKey), authHash: b64(await sha256(authKey)) };
}

const VERSION = 1;
const aad = (rid, rev) => enc.encode(`${rid}|${VERSION}|${rev}`);
async function squeeze(bytes, how) { const s = new Blob([bytes]).stream().pipeThrough(how); return new Uint8Array(await new Response(s).arrayBuffer()); }

/** Locks a player for revision `rev` of record `rid`: version ‖ nonce ‖ AES-GCM(gzip(JSON)). */
export async function lock(player, encKey, rid, rev) {
  const nonce = random(12), packed = await squeeze(enc.encode(JSON.stringify(player)), new CompressionStream('gzip'));
  const shut = new Uint8Array(await subtle().encrypt({ name: 'AES-GCM', iv: nonce, additionalData: aad(rid, rev) }, encKey, packed));
  const out = new Uint8Array(13 + shut.length); out[0] = VERSION; out.set(nonce, 1); out.set(shut, 13); return out;
}
/** Opens a blob. It fails for a wrong key, a changed blob, a blob from another record, or a revision that isn't the one it was locked for. */
export async function unlock(blob, encKey, rid, rev) {
  const b = new Uint8Array(blob); if (b[0] !== VERSION) throw new Error('newer');
  const open = await subtle().decrypt({ name: 'AES-GCM', iv: b.slice(1, 13), additionalData: aad(rid, rev) }, encKey, b.slice(13));
  return JSON.parse(new TextDecoder().decode(await squeeze(new Uint8Array(open), new DecompressionStream('gzip'))));
}

// ---- The proof of work: a plain SHA-256, so thousands of tries a moment don't each wait for WebCrypto.
const K = new Uint32Array([0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5, 0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174, 0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da, 0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967, 0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070, 0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2]);
/** The first 32 bits of SHA-256 of an ASCII text. */
export function sha256Head(text) {
  const n = text.length, blocks = ((n + 8) >> 6) + 1, w = new Uint32Array(blocks * 16);
  for (let i = 0; i < n; i++) w[i >> 2] |= text.charCodeAt(i) << (24 - (i % 4) * 8);
  w[n >> 2] |= 0x80 << (24 - (n % 4) * 8); w[blocks * 16 - 1] = n * 8;
  const h = new Uint32Array([0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19]), m = new Uint32Array(64), r = (x, k) => (x >>> k) | (x << (32 - k));
  for (let b = 0; b < blocks; b++) {
    for (let i = 0; i < 64; i++) m[i] = i < 16 ? w[b * 16 + i] : (r(m[i - 2], 17) ^ r(m[i - 2], 19) ^ (m[i - 2] >>> 10)) + m[i - 7] + (r(m[i - 15], 7) ^ r(m[i - 15], 18) ^ (m[i - 15] >>> 3)) + m[i - 16];
    let [a, bb, c, d, e, f, g, hh] = h;
    for (let i = 0; i < 64; i++) {
      const t1 = (hh + (r(e, 6) ^ r(e, 11) ^ r(e, 25)) + ((e & f) ^ (~e & g)) + K[i] + m[i]) | 0, t2 = ((r(a, 2) ^ r(a, 13) ^ r(a, 22)) + ((a & bb) ^ (a & c) ^ (bb & c))) | 0;
      hh = g; g = f; f = e; e = (d + t1) | 0; d = c; c = bb; bb = a; a = (t1 + t2) | 0;
    }
    h[0] += a; h[1] += bb; h[2] += c; h[3] += d; h[4] += e; h[5] += f; h[6] += g; h[7] += hh;
  }
  return h[0];
}
/** Finds `challenge.n` whose SHA-256 starts with `bits` zero bits (at most 32). Works in short bursts so the game never freezes. */
export async function solve(challenge, bits) {
  const mask = bits >= 32 ? 0xffffffff : ~(0xffffffff >>> bits);
  for (let n = 0; ; n++) {
    if ((sha256Head(`${challenge}.${n}`) & mask) === 0) return `${challenge}.${n}`;
    if (n % 20000 === 19999) await new Promise((go) => setTimeout(go));
  }
}

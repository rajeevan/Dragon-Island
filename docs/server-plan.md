# Server plan: progress sync and playing together

Status: design only, nothing is built yet. Written 2026-12-28.

## In short

- One small Rust program, about 10 to 20 MB of memory, with one SQLite file. It does two things: it keeps encrypted progress for parents who ask for it, and it passes messages between kids who play together.
- The server never sees anything it can read. Progress is encrypted in the browser before it leaves the device, and so is every message between players. The server stores and forwards ciphertext only.
- There are no accounts, emails or names on the server. A family has a **Sync ID** (a random code the game makes) and a **PIN** (chosen by the parent). Both are needed to load the progress on another device.
- Kids play together in a **room**. A parent shares the room link or code. The room key is inside that code, so only the kids in the room can read what is sent. Only the player's name, the dragon's name, its look and where it is on the island are shared.
- Only families with an **invite key** can use the server. The admin makes keys on demand and gives them to parents they know. Together with size caps, rate limits and a small proof of work, this makes the server useless as a free store or relay for anyone else.
- The game itself stays a static page on GitHub Pages. The server is optional: without it, everything works as it does today.

## 1. Goals and rules

1. **No personal data on the server.** No accounts, emails, birthdays or names in readable form. Nothing on the server can tell who a family is.
2. **Encryption happens on the device.** The server only gets ciphertext and random-looking ids. A stolen database must be useless.
3. **Sync is optional and opt-in.** A parent turns it on in the parents' area. The game keeps working offline and without a server.
4. **Ultra light.** One binary, one SQLite file, no other services. It should run on the smallest VPS or a Raspberry Pi.
5. **Safe for children.** Private rooms only, no free text chat, no searching for other players.

## 2. How it fits the game today

- Progress is one JSON object per player (`src/save.js`). It is always saved on the device first.
- `src/stores.js` is already built for this. Every store has `open(id)`, `load()` and `save(data)`, and the newest copy wins. A new `serverStore` is added to `COPIES`, and the game logic does not change.
- `Save.connect()` already asks the player before newer progress from elsewhere replaces what is on the device, and the last load can be undone (`readBefore`).
- The export and import in the parents' area (`src/move.js`) stays. It is the backup when a Sync ID or PIN is lost.

New files in the game (later, not now):

| File | What it does |
| --- | --- |
| `src/vault.js` | Makes the keys from the Sync ID and PIN, and encrypts and decrypts with WebCrypto. No extra library. |
| `src/stores.js` | Gets a `serverStore` that sends and fetches encrypted progress. |
| `src/together.js` | Joins a room, encrypts and sends small updates, and draws the other dragons. |

## 3. Progress sync

### 3.1 What the parent sees

1. In the parents' area: **Keep progress safe online**. The first time on a device, the parent types the **invite key** they got from the admin (see 7.2). Then the parent picks a PIN of 6 digits or more.
2. The game shows the **Sync ID**, for example `K7QM-X2PA-9FDE-HT4W-R6NB`, with a QR code and a "copy link" button. The parent writes it down or saves it.
3. On another device: **Load progress** → type or scan the Sync ID → type the PIN → the game asks "Replace the progress on this device?" as it does today.
4. After that, both devices keep syncing in the background. The PIN is not asked again on that device.
5. The parent can change the PIN, or **Remove online copy**, which deletes it from the server.

### 3.2 The Sync ID

Each device already has its own random player id (`data.id`). That id stays on the device and is never sent. Sync uses a separate code:

- **Sync ID:** 20 random characters in Crockford base32 (no I, L, O or U, so it is easy to read), which is 100 bits. The game makes it with `crypto.getRandomValues`.
- The server never sees the Sync ID itself. It sees only a **record id**: `rid = SHA-256("dragon-island/rid/v1" ‖ SyncID)`, cut to 16 bytes.
- The link form puts the code after `#`, for example `https://rajeevan.github.io/Dragon-Island/#sync=K7QM...`. A browser never sends the part after `#` to any server.

Why a long code and not a short id: a short id plus a short PIN can be guessed by anyone who steals the database, however slow the key making is. With 100 random bits in the Sync ID, the database is useless without the code. The PIN then protects against someone who sees the code, for example on a note on the fridge.

### 3.3 Keys

All of this runs in the browser with WebCrypto, so the game needs no new library.

```
master   = PBKDF2-SHA256(password = SyncID ‖ ":" ‖ PIN,
                         salt     = "dragon-island/sync/v1/" ‖ rid,
                         iterations = 600 000)                       → 32 bytes
encKey   = HKDF-SHA256(master, info = "enc")   → AES-256-GCM key
authKey  = HKDF-SHA256(master, info = "auth")  → 32 bytes, sent to the server
```

- The server stores only `SHA-256(authKey)`. It checks a request by hashing the `authKey` it receives and comparing in constant time.
- `encKey` never leaves the device. It is kept as a non-extractable `CryptoKey` in IndexedDB, so the device can sync without asking for the PIN again, and a script cannot read the key bytes.
- 600 000 PBKDF2 rounds takes about half a second on a phone. That is only paid when the parent types the PIN.
- Argon2id would be stronger against guessing, but it needs a WebAssembly library. Because the Sync ID already carries 100 random bits, PBKDF2 is enough. If the Sync ID is ever made shorter, switch to Argon2id (for example with `hash-wasm`, about 20 KB).

### 3.4 Brute force on the PIN

Three layers:

1. **Offline (stolen database):** the attacker needs the Sync ID (100 bits) as well as the PIN. That cannot be guessed.
2. **Online, attacker knows the Sync ID but not the PIN:** the server gives out the ciphertext only after a correct `authKey`. So every PIN guess is a request to the server, and the server counts them:
   - After 5 wrong tries the record locks for 1 minute, then 2, 4, 8 ... up to 24 hours. A correct try resets the count.
   - With 6 digits, that is less than 1 guess in 10 000 per month.
   - The count is per record, so changing IP addresses does not help.
3. **Per IP address:** an in-memory limit of 30 requests a minute on the sync routes, and 10 new records an hour. IP addresses are never written to disk.

One thing the plan accepts: someone who has the stolen database **and** the Sync ID can try PINs offline. That needs two separate leaks, and a longer PIN helps. The parents' area can suggest 8 digits.

### 3.5 What is stored

The encrypted blob is:

```
blob = version (1 byte) ‖ nonce (12 bytes) ‖ AES-GCM( gzip(JSON of the player) )
AAD  = rid ‖ version
```

- `gzip` uses the browser's `CompressionStream`. A save is a few tens of KB as JSON and much smaller once compressed.
- The server refuses blobs over 256 KB.
- The JSON inside is exactly what `src/save.js` keeps today, including `updated`. The server cannot see `updated`, so ordering uses a revision number (below).

### 3.6 Two devices at once

- Every record has a `rev` number. A save sends the `rev` it is based on. If the server has a newer one, it answers `412` and the device fetches the newer copy.
- The device then decides as it does today: the copy with the newest `updated` wins, and the player is asked before their progress is replaced.
- Later, a merge per sum (keeping the best of `learn` and `history` from both) would lose nothing. That is a game change and can come later.

### 3.7 Changing the PIN

The device makes new keys from the same Sync ID and the new PIN, encrypts again, and sends the new blob and new `SHA-256(authKey)` with the old `authKey` as proof. Other devices get `401` on their next sync and ask for the new PIN once.

## 4. Playing together

### 4.1 What the kids see

- A parent taps **Play together** in the parents' area. Making a room needs a family pass (7.2), but joining one does not, so a friend's family only needs the link. The game makes a room and shows a **room code** like `TQ4M-9XKD-2P`, a QR code and a "share link" button.
- The other kids open the link (or a parent types the code). They appear on the same island with their own dragon, rider, colours and clothes.
- Each kid answers **their own sums at their own level**. When everyone has finished a stop, the group walks or flies on together. A kid who is waiting sees the others working and can send a cheer.
- Kids can wave, cheer and send a few fixed stickers (a heart, a thumbs up, a dragon, fire). There is no typing.
- They can fight a boss together: every right answer from anyone takes away some of the boss's power.

### 4.2 The room code and key

- **Room code:** 10 random characters in Crockford base32 (50 bits).
- `roomId = SHA-256("dragon-island/room/v1" ‖ code)`, cut to 16 bytes. The server only sees this.
- `roomKey = PBKDF2-SHA256(code, salt = "dragon-island/room-key/v1", 100 000 rounds)`, then HKDF to an AES-256-GCM key.
- A room lives for at most 24 hours and is forgotten when everyone has left. Guessing 50 bits through 100 000 PBKDF2 rounds in that time is not practical, and joining by guessing is limited per IP.
- Only the host can create a room: its `JOIN` carries the hash of the host token. A `JOIN` for a room that doesn't exist is refused, and failed joins count toward the per-IP limit.
- The link form is `.../Dragon-Island/#room=TQ4M9XKD2P`. The code stays in the `#` part and never reaches a server.

### 4.3 What is shared

Only what is needed to draw the friend and their place in the game:

| Field | Example | Limits |
| --- | --- | --- |
| `name` | "Mia" | up to 12 letters; parents can choose "dragon name only" |
| `dragon` | "Sparky" | up to 12 letters |
| `look` | colour, girl or boy rider, clothes worn | only ids the game knows |
| `place` | island and stop number | numbers only |
| `pose` | position, heading, walking or flying | about 5 times a second while moving |
| `events` | stop done, cheer, wave, sticker | fixed list |

Not shared: progress, mistakes, the report, hearts or stars, the Sync ID, the parent's settings. Every client checks what it receives (lengths, known ids, numbers in range) and drops anything else, so a broken or rude client can't crash the game or show odd things.

### 4.4 Encryption of room messages

```
message = AES-GCM(roomKey, nonce = 12 random bytes,
                  plaintext = JSON { t: type, s: senderId, n: counter, ... },
                  AAD = roomId)
```

- Each player picks a random `senderId` when it joins. The counter `n` rises with every message, and others drop a message with an old counter (replay).
- Everyone in a room shares one key, so a kid in the room could pretend to be another kid in that room. For friends playing together that is acceptable. If it matters later, each player can sign with its own key (Ed25519 in WebCrypto), and the room can use a fresh key per game.

### 4.5 Keeping it safe for kids

- Rooms are private. There is no list of rooms and no way to find strangers.
- Playing together is off until a parent turns it on in the parents' area.
- The kid who made the room is the host. The host gets a random **host token** and the server keeps only its hash. With it, the host can remove a player or lock the room, and the server enforces that.
- At most 4 players per room (6 later, if it works well).
- No free text, no voice, no pictures.

## 5. Protocol

All traffic is HTTPS and WSS. The server allows only the game's own address (`https://rajeevan.github.io`) as a CORS origin. Every request carries `v1` in the path, so the protocol can change later without breaking old games.

### 5.1 Sync (HTTP)

Headers: `Authorization: DI <authKey in base64url>`, and `If-Match: <rev>` when saving. Creating a record also needs `X-DI-Pass: <family pass>` and `X-DI-Work: <proof of work>` (section 7).

| Request | Answer |
| --- | --- |
| `PUT /v1/sync/{rid}` with no `If-Match` and a blob | `201 {rev: 1}` makes a new record. `409` if it exists already. |
| `GET /v1/sync/{rid}` | `200 {rev, blob}`, `401` wrong PIN (counted), `404` none, `429 {retryAfter}` locked |
| `PUT /v1/sync/{rid}` with `If-Match: rev` and a blob | `200 {rev}`, or `412 {rev}` when the server has a newer one |
| `POST /v1/sync/{rid}/rekey` with `{auth, blob}` | `200 {rev}` after a PIN change |
| `DELETE /v1/sync/{rid}` | `204`, the record is gone |
| `GET /v1/work` | `200 {challenge, bits}`, a fresh puzzle for the proof of work, valid for 2 minutes |
| `POST /v1/invite/redeem` with `{invite, work}` | `200 {pass}`, a family pass for this device. `403` for an unknown, used-up or expired key |
| `GET /v1/health` | `200 ok` |

### 5.2 Rooms (WebSocket)

`wss://<server>/v1/room/{roomId}`. Each frame is binary:

```
client → server:  0x01 JOIN      host-token-hash, family pass, proof of work (only from the host when it creates the room)
                  0x02 SEND      ciphertext                       → to all others in the room
                  0x03 KICK      host token, slot                 → host only
                  0x04 LOCK      host token                       → no new joins
server → client:  0x81 WELCOME   your slot, slots already here
                  0x82 DATA      slot of sender, ciphertext
                  0x83 JOINED    slot
                  0x84 LEFT      slot
                  0x85 CLOSED    reason (full, locked, kicked, expired)
```

- The server never opens the ciphertext. It only knows how many people are in a room and how much they send.
- Limits: frames up to 2 KB, 20 frames a second per player, 4 players a room, 2 000 rooms per server, 30 minutes idle and 24 hours at most.
- Rooms live only in memory. After a server restart, the games join again with the same code, and each player sends its `hello` again.

Bandwidth: 4 players × 5 updates a second × about 150 bytes is roughly 10 KB a second per room on the server. A phone connection is plenty.

## 6. The server

### 6.1 Rust crates

| Crate | Why |
| --- | --- |
| `tokio` | async runtime |
| `axum` (with `ws`) | HTTP routes and WebSockets |
| `tower-http` | CORS, request size limits, timeouts |
| `rusqlite` (`bundled`) | SQLite, built in, no system library needed |
| `sha2`, `subtle`, `base64` | hashing and constant-time compare |
| `serde`, `serde_json` | JSON answers |
| `tracing` | logs, without IP addresses or ids |

There is no crypto on the server beyond hashing, because all encryption is in the browser. The whole server should be roughly 600 to 900 lines.

### 6.2 SQLite schema

```sql
PRAGMA journal_mode = WAL;
PRAGMA synchronous = NORMAL;

CREATE TABLE sync (
  rid          BLOB    PRIMARY KEY,      -- 16 bytes: SHA-256 of the Sync ID, cut
  auth         BLOB    NOT NULL,         -- 32 bytes: SHA-256(authKey)
  rev          INTEGER NOT NULL,         -- rises with every save
  blob         BLOB    NOT NULL,         -- version ‖ nonce ‖ ciphertext, max 256 KB
  created_day  INTEGER NOT NULL,         -- days since 1970, not the exact time
  touched_day  INTEGER NOT NULL,         -- last read or write, in days
  fails        INTEGER NOT NULL DEFAULT 0,
  locked_until INTEGER NOT NULL DEFAULT 0, -- unix seconds
  pass_id      INTEGER NOT NULL           -- the family pass that made it (see 7.2)
);

CREATE TABLE passes (
  id           INTEGER PRIMARY KEY,
  hash         BLOB    NOT NULL UNIQUE,  -- SHA-256 of the family pass
  created_day  INTEGER NOT NULL,
  revoked      INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE invites (
  hash         BLOB    PRIMARY KEY,      -- SHA-256 of the invite key; the key itself is never stored
  uses_left    INTEGER NOT NULL,         -- devices that can still redeem it (default 4)
  expires_day  INTEGER NOT NULL,
  pass_id      INTEGER REFERENCES passes(id)  -- the family pass it gives, after the first use
);

CREATE TABLE meta (key TEXT PRIMARY KEY, value TEXT NOT NULL);  -- schema version
```

- Times are kept as days on purpose, so the database doesn't show when a child plays.
- A daily job deletes records not touched for 400 days. The parents' area says so.
- Rooms are not in SQLite.
- No table holds a name, email or note. If the admin wants to remember which family got which key, they keep that list themselves, off the server.

### 6.3 Hosting

- **Recommended:** the smallest VPS at any provider in the EU, with Caddy in front for HTTPS (it gets certificates by itself) and the Rust binary as a `systemd` service. Caddy passes `/v1/*` and WebSockets through.
- **Alternatives:** a Raspberry Pi at home behind Cloudflare Tunnel, or a container on Fly.io with a small volume for the SQLite file.
- Build as a static `musl` binary in GitHub Actions and copy it over, or ship a tiny container image.
- **Backups:** `sqlite3 data.db ".backup backup.db"` once a day to another place, or Litestream. A backup is ciphertext too.
- **Logs:** method, route, status and time only. No IP addresses, `rid`, `roomId` or bodies.

### 6.4 Footprint (estimates)

| | |
| --- | --- |
| Binary | 5 to 10 MB |
| Memory, idle | 10 to 20 MB |
| Memory per active room | a few KB |
| Database | about 20 to 50 KB per family, so 1 000 families is under 50 MB |
| CPU | close to nothing: hashing and passing bytes |

## 7. Abuse prevention

There is no way to prove that a request really comes from the game, because anyone can copy a web page's code. So the aim is to make abuse useless and cheap to block, not impossible.

### 7.1 Make it useless

- The server only takes the formats in section 5: sync blobs up to 256 KB, room frames up to 2 KB, and a fixed list of frame types. Anything else is refused at once.
- A room passes frames only between its own members, for at most 24 hours. That makes it no good as a free file store or a chat relay.
- Sync records that are not used for 400 days are deleted.
- **Hard caps:** the whole database stops taking new records at 1 GB, and the server stops making new rooms at 2 000. Existing families keep working.

### 7.2 Parent invite keys

Only families with an invite key can make a sync record or a room. Joining a friend's room needs no key.

**How the admin makes keys.** On the server, one command makes a key on demand:

```
dragon-server invite new                 # one key, 4 devices, valid 30 days
dragon-server invite new --uses 2 --days 7
dragon-server invite list                # counts only: uses left and expiry
dragon-server pass revoke <pass id>      # stop a family's pass
```

The key looks like `INV-7KQM-X2PA-9FDE` (60 random bits). The server stores only its SHA-256 hash, the uses left and the expiry day, with no name or note. The admin sends the key to the parent by any channel they like.

**How the parent uses it.** In the parents' area, the first time on a device, the parent types or pastes the invite key. The game sends it to `POST /v1/invite/redeem` and gets back a **family pass**: 32 random bytes, kept on the device next to the sync keys. The server stores only the pass's hash.

- One key can be redeemed on up to 4 devices (its `uses`), and all of them get the same family pass. A key that is used up or expired is refused.
- The pass is sent when a sync record or a room is made. Everyday saving and loading use the `authKey` as before, so a revoked pass stops new records and rooms but does not lock a family out of progress they already have.
- The admin can revoke a pass. Records made with a revoked pass can then be deleted with one command, if it was abused.
- Wrong invite keys count toward the per-IP limit (10 tries an hour).

**Why a pass and not the key itself:** the key is short-lived and may sit in a chat message. The pass never leaves the device, so a leaked key stops working after its uses or days, and the pass can be revoked without touching the key list.

### 7.3 Limit the volume

- Per IP address, in memory only: 30 sync requests a minute, 10 new records or rooms an hour, 10 invite tries an hour, and 4 open WebSockets.
- Per room: at most 4 players and 20 frames a second per player. A player that goes over is disconnected.
- Per record: the PIN lock from 3.4.

### 7.4 Light gatekeeping

- **Origin check:** the server only accepts requests and WebSocket upgrades with `Origin: https://rajeevan.github.io` (plus `http://localhost` when testing). That stops other websites from using the server in a visitor's browser. It doesn't stop scripts, which is what the invite key is for.
- **Proof of work:** making a sync record, redeeming an invite key and creating a room each need a small puzzle. The game fetches a challenge from `GET /v1/work` and looks for a number so that `SHA-256(challenge ‖ number)` starts with about 18 zero bits. That takes about half a second on a phone, in a Web Worker so the game doesn't freeze. The server checks it with one hash. It only matters for mass abuse, so the difficulty can be raised when needed.

### 7.5 Infrastructure

- Put the server behind **Cloudflare's free plan** (DNS proxy). It hides the server's address and absorbs floods, and it passes WebSockets through. With a Raspberry Pi at home, Cloudflare Tunnel does the same without opening a port.
- **Alerts without personal data:** the server keeps counters only (requests, refusals by reason, rooms, database size) on a `/v1/stats` route that only the admin can read. A simple cron job mails or pings the admin when refusals jump or the database nears its cap.

### 7.6 Later: invite keys by email

Later, a parent could type an email address and get an invite key automatically. An email address is personal data, so this needs care:

- **Keep it apart.** The email is used only to send the key. It is never linked to the key's hash, the family pass, a sync record or a room. After sending, the server forgets the address.
- **Store as little as possible.** To stop the same address asking again and again, keep only `HMAC(server secret, lowercase email)` and the day, and delete it after 30 days.
- **Ask clearly.** The form says what the email is for, that it is deleted after sending, and links to a short privacy note. Only a parent should do this, behind the parents' lock.
- **Who sends it.** Sending needs a mail service (for example a transactional email provider). That service then handles the address too, so pick one in the EU with a data processing agreement, and don't let it keep the mail longer than needed.
- **Allow-list option.** If it should stay limited to families you know, the admin can add allowed addresses or domains, and others get no key.
- **Abuse.** The same limits apply: proof of work, a per-IP limit, and at most one key a day per address.
- Under GDPR this makes the admin a data controller for those emails, even if only briefly. That needs a privacy note and a way to ask for deletion. This is not legal advice.

## 8. Order of work

1. **Server, sync part:** the routes in 5.1, the schema, the limits, invite keys and family passes (section 7), and tests. Run it locally.
2. **Game, sync part:** `src/vault.js`, `serverStore`, the proof of work, and the screens in the parents' area, including "enter invite key". Test two browsers against the local server.
3. **Server, rooms:** the WebSocket relay in 5.2.
4. **Game, together:** drawing other dragons, `hello` and `pose`, stickers, waiting for each other at a stop.
5. **Co-op extras:** fighting a boss together, and a shared reward at the end of an island.
6. Put the server online, then test on real phones over Wi-Fi and mobile data.

## 9. Risks

| Risk | What we do |
| --- | --- |
| A parent loses the Sync ID or PIN | Nothing can be recovered, by design. The game shows the code clearly, offers QR and copy, and the file export stays as a backup. |
| Database stolen | Useless without the Sync ID. Only ciphertext and hashes are inside. |
| Database **and** a Sync ID leak | The PIN can then be guessed offline. Suggest 8 digits. |
| The server itself is taken over | It still can't read progress or rooms. The game is served by GitHub Pages, not by this server, so a taken-over server cannot change the game's code to steal keys. Keep it that way. |
| Someone in a room pretends to be another kid | Acceptable for friends. Signing per player can be added later. |
| A modified client sends rude or broken data | No free text, and every field is checked against known values. |
| The server sees metadata | IP addresses while connected, sizes, times, and how many kids are in a room. Nothing is written to disk. |
| Privacy rules (GDPR) | No names or accounts, and progress is encrypted. An IP address still counts as personal data while it is in memory, so a short privacy note is needed. This is not legal advice. |
| Server costs or attacks | Invite keys, limits per IP and per room, size caps, proof of work, Cloudflare, and hard caps on rooms and database size (section 7). Sync and play stop gracefully when the server is down. |
| An invite key or family pass leaks | Keys run out after their uses or days. A pass can be revoked with one command, which stops new records and rooms for it. |
| Someone copies the game page to use the server | The Origin check stops other websites in browsers. Scripts still need an invite key. |
| Two devices save at once | `rev` check, then "newest wins" with the player asked, as today. A merge per sum later. |

## 10. Open questions for Rajeevan

1. **Rewards in a group:** a kid who finished an island already and joins a friend there would earn nothing, because nothing pays twice. Is that fine, or should playing together give a small capped reward, like the daily review reward?
2. **Different levels:** when two kids are far apart (one on Volcano, one on Star), whose island do they play on? The plan says the host's island, with everyone doing their own sums at their own level. Tables must still not be asked before Snow Island.
3. **Waiting:** should the group wait at each stop for the slowest kid, or can the fast one go ahead and wait at the next stop?
4. **The PIN:** 6 digits minimum, or allow 4? With 4, online guessing stays slow, but an offline attack after two leaks is quicker.
5. **Sync ID length:** 20 characters is safe but long to type. With QR and links, typing should be rare. Is that okay?
6. **Names:** show the child's name to friends, or the dragon's name only by default?
7. **Where to host:** a VPS, a Raspberry Pi at home, or Fly.io? And which domain, for example a subdomain of rajeevan.dev?
8. **The claude.ai test page:** it may not be allowed to connect to an outside server. The public GitHub Pages version can. Is it fine if playing together only works there?
9. **Invite keys:** how many devices per key (the plan says 4), and how long a key stays valid before it is used (the plan says 30 days)?
10. **Emails later:** worth it, or is handing out keys by hand enough for the families you know?

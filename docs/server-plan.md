# Server plan: progress sync and playing together

Status: design only, nothing is built yet. Written 2026-12-28, checked for security and privacy 2026-12-29.

## In short

- One small Rust program, about 10 to 20 MB of memory, with one SQLite file. It runs in a Docker container at home and is reached from outside through a Cloudflare tunnel, which gives it HTTPS without opening any port. It does two things: it keeps encrypted progress for parents who ask for it, and it passes messages between kids who play together.
- The server never sees anything it can read. Progress is encrypted in the browser before it leaves the device, and so is every message between players. The server stores and forwards ciphertext only.
- There are no accounts, emails or names on the server. A family has a **Sync ID** (a random code the game makes) and a **PIN** (chosen by the parent). Both are needed to load the progress on another device.
- Kids play together in a **room**. A parent shares the room link or code. The room key is inside that code, so only the kids in the room can read what is sent. Only the dragon's name, its look and where it is on the island are shared, never the child's name. At most 4 kids play together.
- Only families with an **invite key** can use the server. The admin makes keys on demand and gives them to parents they know. Together with size caps, rate limits and a small proof of work, this makes the server useless as a free store or relay for anyone else.
- The game itself stays a static page on GitHub Pages. The server is optional: without it, everything works as it does today.

## 1. Goals and rules

1. **No personal data on the server.** No accounts, emails, birthdays or names in readable form. Nothing on the server can tell who a family is.
2. **Encryption happens on the device.** The server only gets ciphertext and random-looking ids. A stolen database must be useless.
3. **Sync is optional and opt-in.** A parent turns it on in the parents' area. The game keeps working offline and without a server.
4. **No contact unless asked.** The game doesn't talk to the server at all, not even at start, unless a parent has turned on sync or playing together on that device. So families who don't use it never send their IP address anywhere new.
5. **Ultra light.** One binary, one SQLite file, no other services. It runs in a Docker container on a computer at home.
6. **Safe for children.**
7. **The game's code is the trust anchor.** All keys live in the game in the browser, so whoever can change the game's code could steal them. The game is served by GitHub Pages, never by this server (see 9). Private rooms only, no free text chat, no searching for other players.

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

1. In the parents' area: **Keep progress safe online**. The first time on a device, the parent types the **invite key** they got from the admin (see 7.2). Then the parent picks a PIN of **at least 6 digits**. The game refuses a shorter one.
2. The game shows the **Sync ID**, for example `K7QM-X2PA-9FDE-HT4W-R6NB`, with a QR code and a "copy link" button. The parent writes it down or saves it.
3. On another device: **Load progress** → type or scan the Sync ID → type the PIN → the game asks "Replace the progress on this device?" as it does today.
4. After that, both devices keep syncing in the background. The PIN is not asked again on that device.
5. The parent can change the PIN, see and remove the devices that sync (3.8), or **Remove online copy**, which deletes it from the server.
6. **Show Sync ID** later asks for the PIN first. The parents' lock is a sum, which a child might solve, so the PIN guards the code.

### 3.2 The Sync ID

Each device already has its own random player id (`data.id`). That id stays on the device and is never sent. Sync uses a separate code:

- **Sync ID:** 20 random characters in Crockford base32 (no I, L, O or U, so it is easy to read), which is 100 bits. The game makes it with `crypto.getRandomValues`.
- The server never sees the Sync ID itself. It sees only a **record id**: `rid = SHA-256("dragon-island/rid/v1" ‖ SyncID)`, cut to 16 bytes.
- The game always offers the Sync ID three ways: as text, as a **QR code** to scan with the other device, and as a **link** to copy or send. Typing it is the last resort.
- The link form puts the code after `#`, for example `https://rajeevan.github.io/Dragon-Island/#sync=K7QM...`. A browser never sends the part after `#` to any server. The game reads it and then removes it from the address bar and history with `history.replaceState`, so it doesn't stay in the browser history or get shared again by accident.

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
- The device also keeps the `authKey`, its **device token** (3.8) and the Sync ID in IndexedDB. These must be readable, because they are sent or shown. The PIN itself is never stored.
- The game page gets a strict Content Security Policy (a `<meta>` tag): scripts only from the page itself, and connections only to `https://dragons.rajeevan.dev` and `wss://dragons.rajeevan.dev`. That limits what injected code could do or where it could send keys. Since a family can choose its own server (6.5), such a policy can't name one server; it would have to allow any `https:` and `wss:` address. The game has no such policy yet.
- 600 000 PBKDF2 rounds takes about half a second on a phone. That is only paid when the parent types the PIN.
- Argon2id would be stronger against guessing, but it needs a WebAssembly library. Because the Sync ID already carries 100 random bits, PBKDF2 is enough. If the Sync ID is ever made shorter, switch to Argon2id (for example with `hash-wasm`, about 20 KB).

### 3.4 Brute force on the PIN

Three layers:

1. **Offline (stolen database):** the attacker needs the Sync ID (100 bits) as well as the PIN. That cannot be guessed.
2. **Online, attacker knows the Sync ID but not the PIN:** the server gives out the ciphertext only after a correct `authKey`. So every PIN guess is a request to the server, and the server counts them:
   - After 5 wrong tries the record locks for 1 minute, then 2, 4, 8 ... up to 24 hours. A correct try resets the count.
   - The lock only applies to requests **without** a known device token (3.8). Devices that are already set up keep syncing, so someone who guesses PINs can't lock a family out of its own progress.
   - With 6 digits, that is less than 1 guess in 10 000 per month.
   - The count is per record, so changing IP addresses does not help.
3. **Per IP address:** an in-memory limit of 30 requests a minute on the sync routes, and 10 new records an hour. IP addresses are never written to disk.

One thing the plan accepts: someone who has the stolen database **and** the Sync ID can try PINs offline. That needs two separate leaks, and a longer PIN helps. The PIN is at least 6 digits, and the parents' area suggests 8.

### 3.5 What is stored

The encrypted blob is:

```
blob = version (1 byte) ‖ nonce (12 bytes) ‖ AES-GCM( gzip(JSON of the player) )
AAD  = rid ‖ version ‖ rev
```

- `gzip` uses the browser's `CompressionStream`. A save is a few tens of KB as JSON and much smaller once compressed.
- The server refuses blobs over 256 KB.
- `rev` is in the AAD, and each device remembers the highest `rev` it has seen. So the server can't hand out an older copy as if it were new (a rollback), or a blob from another record, without the device noticing.
- The JSON inside is exactly what `src/save.js` keeps today, including `updated`. The server cannot see `updated`, so ordering uses a revision number (below).

### 3.6 Two devices at once

- Every record has a `rev` number. A save sends the `rev` it is based on. If the server has a newer one, it answers `412` and the device fetches the newer copy.
- The device then decides as it does today: the copy with the newest `updated` wins, and the player is asked before their progress is replaced.
- Later, a merge per sum (keeping the best of `learn` and `history` from both) would lose nothing. That is a game change and can come later.

### 3.7 Changing the PIN

The device makes new keys from the same Sync ID and the new PIN, encrypts again, and sends the new blob and new `SHA-256(authKey)` with the old `authKey` as proof.

- All other device tokens are removed. Other devices get `401 {reason: "rekeyed"}` on their next sync and ask the parent for the new PIN once.
- The server keeps the old auth hash for 30 days, only to answer "rekeyed". A device with the old key is not counted as a wrong PIN try, so it can't lock the record by retrying.
- Changing the PIN is also how a parent shuts out a lost or stolen device in one go.

### 3.8 Devices

- The first time a device opens a record with the right PIN, it makes a random **device token** (32 bytes) and the server keeps its hash, at most 8 per record. The device sends it with every request after that.
- The parents' area shows "3 devices sync this progress", with the day each was added, and can remove one. The server knows nothing else about a device.
- A request needs the right `authKey` **and**, except when adding a new device, a known device token.

## 4. Playing together

Playing together is a trip that friends take on one island. Each kid still does their own sums at their own level. What they share is the island, the walk between stops, cheering each other on and the boss at the end.

### 4.1 Starting and joining

1. A parent taps **Play together** in the parents' area. Making a room needs a family pass (7.2). Joining one does not, so a friend's family only needs the link. But the friend's parent must also have turned on playing together on that device. Otherwise the link shows "Ask a grown-up to turn on playing together".
2. The game makes a room and shows a **room code** like `TQ4M-9XKD-2PWA`, a QR code and a "share link" button. The parent sends the link to the other parents.
3. Each child's screen becomes a **camp** on the island the child is at. Each friend who joins lands next to the child's dragon, with the dragon's name above it. (Built this way in step 4, instead of a camp on the world map: the map is only used to pick the island.)
4. When everyone is there, the host picks an island that every kid has reached (4.2) and taps **Let's go!** All dragons fly there together. **The room locks itself at that moment**, so a forwarded link no longer lets anyone in.
5. To let a late friend in, the host taps **Open the camp** again. The friend lands at the group's current stop and starts on the next stop with everyone, if they have reached that island. Otherwise the game tells them to join the next trip.

**Leaving and coming back:**

- When a phone locks or loses signal, that kid's dragon curls up and sleeps. The game joins again by itself, and the server keeps the kid's place for 2 minutes. The others don't wait for a sleeping dragon.
- When the play-time limit that parents set runs out, that kid's dragon waves and flies home. The others carry on.
- If the host leaves, the trip goes on. The next player in line takes over the job of keeping everyone in step (4.8). Removing a player or locking the room waits until the host is back.
- A room ends 30 minutes after the last player leaves, or after 24 hours.

### 4.2 Which island

- The group can only go to islands that **every** kid in the room has reached. The host picks one of those on the map. Islands that someone hasn't reached yet are greyed out, without saying who.
- Each kid's sums always come from **their own** learning, never from the island. A kid who isn't at Snow Island yet never gets times tables. The island is the place, not the sums.
- The map suggests the newest island everyone has reached, so the trip is close to where the kids are.

### 4.3 A stop together

- At a stop, every kid gets their own 8 sums (at most 2 extra after mistakes), as when playing alone. The helpers (splitting, number line, try alone) work as usual.
- Friends' dragons stand still at fixed places around the stop, so nothing jumps around, also sideways.
- Each kid sees how far the others are as dots under their dragon's name, for example "Sparky ●●●●●○○○". They don't see the others' sums or mistakes at a stop.
- **Everyone waits.** A kid who is done first waits at the stop until all friends are done. Then all dragons walk or fly to the next stop together. There is no timer, and nobody is hurried or left behind.
- While waiting, a kid can cheer and send stickers, and gets the bow and arrow puzzle if it is their turn for one.
- A sleeping dragon (4.1) is not waited for. It catches up when it wakes.

**Ask a friend.** Rajeevan's idea (2026-12-29): a kid who is stuck can ask a friend to answer.

1. Next to the sum there is an **Ask a friend** button. It shows after the first wrong pick, so a kid tries alone first.
2. The game picks **one** friend to ask: first a friend who is waiting (already done with the stop), otherwise the friend with the most sums done. A sleeping friend is never asked.
3. That friend gets a prompt over their own game: "Sparky asks you: 7 + 8 = ?", with the same choices. Their own sums pause until they answer.
4. The friend picks an answer, or taps **I don't know**. Then the next friend is asked, and if nobody knows, the stuck kid gets the usual helper (splitting or the number line).
5. The friend's pick shows on the stuck kid's screen: "Rex says 15". The stuck kid still taps the answer themselves.

Rules (decided by Rajeevan, 2026-12-29):

- Only friends who have reached the island the sum comes from can be asked, so a kid below Snow Island never gets a times table. If no friend fits, the button doesn't show.
- At most 2 asks per stop, so it stays a help and not a shortcut.
- A sum solved with a friend's help counts as **not yet known**: it comes back sooner, shows in the report as "asked a friend", and pays nothing, like a sum with too many wrong picks.
- A friend who answers right gets a small together reward, within the same daily cap. A wrong pick from the friend is only shown as their suggestion, with no "wrong" sign in front of the others.

### 4.4 Boss, friendly monster and extra challenges

- **No skipping.** The friendly monster still comes halfway and asks its 3 sums, as practice, but the skip to the next island is off during a trip.
- **Everyone waits for the boss.** The boss fight starts when every kid has reached it.
- **The boss asks in turns.** The boss dragon asks the kids one at a time, round and round, 3 questions for each kid. With 3 kids, that is 9 questions: kid 1, kid 2, kid 3, kid 1, and so on.
  - Each question is at **that kid's own level**, from their own learning.
  - **Every screen shows the question**, with whose turn it is: "Sparky's turn!" with that dragon lit up and the others dimmed.
  - Only the kid whose turn it is can answer. The others watch and can cheer.
  - The others see "Sparky is thinking…" and then the right answer with a celebration. Wrong picks are seen only by the kid who made them, so nobody looks wrong in front of friends.
  - There is no timer. If the kid whose turn it is falls asleep (4.1), their turn is skipped and comes back when they wake.
- **One power bar.** Every right answer takes a piece off the boss's power. The pieces are sized so that the last right answer empties the bar, and everyone wins together.
- **Extra challenges** (side quests, Shape Island) and the wardrobe are only for playing alone, at least at first.

### 4.5 Rewards and progress

Rewards in a trip are **small**, and nothing pays twice:

- Each finished stop gives a small **together reward**, at most 11 a day, like the review reward. Parents can switch it off.
- If a kid is at exactly this island and stop in their own game, finishing it also counts as their normal progress, with the normal reward instead of the together reward.
- The sums always count for the kid's learning (memory check and report), but a trip never unlocks stops or islands by itself.
- Beating a boss together gives each kid a small sticker, only once per boss.

### 4.6 What the kids see of each other

| Shown | Not shown |
| --- | --- |
| The **dragon's name** only | The child's own name. It never leaves the device. |
| The dragon's colour, the girl or boy rider, and the clothes worn | Hearts or stars, and what is in the wardrobe but not worn |
| Where the dragon is, and the dots for how far along it is | Sums and mistakes at stops, and the report |
| The boss question during that kid's turn, and the right answer | Wrong picks, even in a boss turn |
| A sum someone asks **you** about, and your suggestion to them | Sums asked of other friends |
| Cheers, waves and stickers | Which islands each kid has reached. The map only greys out islands, without names. (The newest island each kid reached is sent to the friends' games, so they can work out the shared islands. It is not shown, but a changed game could read it.) |

Everyone sees the game in their own language, and stickers need no words. Kids can wave, cheer and send a few fixed stickers (a heart, a thumbs up, a dragon, fire, a star, "well done"). There is no typing.

### 4.7 Movement on screen

- The game's path is fixed, so a dragon's place is just "how far along the path" plus walking or flying. That is a few bytes, not 3D positions.
- Each game sends its `pose` about 5 times a second, only while moving. At a stop it sends nothing.
- The other games play these back 200 ms late and glide between them, so movement looks smooth even on mobile data.
- Each friend walks in their own lane beside the path, so dragons never overlap. Each kid's camera follows only their own dragon.

### 4.8 Keeping everyone in step

The server only passes messages on and can't read them, so one game in the room keeps the shared state: the **leader**. That is the host, or the next player in line when the host is away.

- The leader keeps the island the host picked, moves the group on when everyone is done, and keeps the boss's turn order and power bar.
- The others send what they did ("stop done", "solved"). The leader sends the result to everyone.
- If the leader drops out, the player with the next slot number becomes leader and sends the current state again. All games know the slot order from the server, so they agree without talking.
- Who sent a message is taken from the **slot the server puts on it**, not from what the message says. So a kid's game can't send a `plan` as if it were the leader, or a `solved` for someone else's boss turn. Messages of a type that slot may not send are dropped.

Messages inside the encryption (JSON, every one with sender id and counter, see 4.11):

| Type | Who sends it | What is in it | How often |
| --- | --- | --- | --- |
| `hello` | everyone | game version, dragon name, look, the newest island reached | on joining, and when someone new joins |
| `state` | everyone | island, stop, sums done (0 to 10), walking, waiting or sleeping | when it changes |
| `pose` | everyone | how far along the path, lane, walking or flying | 5 a second while moving |
| `cheer` | everyone | a sticker or wave from a fixed list | at most 1 a second |
| `done` | everyone | "my stop is done" | when it happens |
| `ask` | the kid whose boss turn it is | the question at their own level, and the choices | once per turn |
| `solved` | the kid whose boss turn it is | the right answer is found (wrong picks are not sent) | once per turn |
| `askfriend` | the stuck kid | the sum and choices, and which friend is asked | at most 2 per stop |
| `reply` | the asked friend | their pick, or "I don't know" | once per ask |
| `plan` | leader | island, current stop, go or wait, whose boss turn, boss power | when it changes, and every 10 seconds |
| `bye` | everyone | leaving on purpose (time is up, closed) | once |

A game with another major version shows "Ask a grown-up to update the game" instead of joining, so old and new games don't get mixed up.

### 4.9 The room code and key

- **Room code:** 12 random characters in Crockford base32 (60 bits), shown as `TQ4M-9XKD-2PWA`. Mostly it travels as a link or QR code.
- Both the room id and the key come from one slow step, so neither can be found quickly from the other:

```
stretched = PBKDF2-SHA256(code, salt = "dragon-island/room/v1", 100 000 rounds)
roomId    = HKDF(stretched, info = "id")   → 16 bytes, the only thing the server sees
roomKey   = HKDF(stretched, info = "key")  → AES-256-GCM key
```

- Why: if the room id were a plain SHA-256 of the code, the server or Cloudflare could try every code at billions a second, find the code from the room id, and read the room. With the slow step first, each try costs 100 000 rounds, and 60 bits can't be searched in the 24 hours a room lives.
- Joining by guessing is limited per IP.
- Only the host can create a room: its `JOIN` carries the hash of the host token. A `JOIN` for a room that doesn't exist is refused, and failed joins count toward the per-IP limit.
- The link form is `.../Dragon-Island/#room=TQ4M9XKD2PWA`. The code stays in the `#` part and never reaches a server, and the game removes it from the address bar after reading it.

### 4.10 Checking what comes in

Every game checks every message it receives and drops anything else, so a broken or changed game can't crash the others or show odd things:

- dragon names up to 12 letters, and only letters, digits and spaces
- look, stickers and islands only from ids the game knows
- numbers in range, and at most the rates in 4.8

### 4.11 Encryption of room messages

```
message = AES-GCM(roomKey, nonce = 12 random bytes,
                  plaintext = JSON { t: type, s: senderId, n: counter, ... },
                  AAD = roomId)
```

- Before encrypting, each message is padded to 64, 256 or 1 024 bytes. Otherwise the size alone would show the server and Cloudflare which kind of message it is.
- Each player picks a random `senderId` when it joins. The counter `n` rises with every message, and others drop a message with an old counter (replay).
- Everyone in a room shares one key, so a kid in the room could pretend to be another kid in that room. For friends playing together that is acceptable. If it matters later, each player can sign with its own key (Ed25519 in WebCrypto), and the room can use a fresh key per game.

### 4.12 Keeping it safe for kids

- Rooms are private. There is no list of rooms and no way to find strangers.
- Playing together is off until a parent turns it on in the parents' area.
- The kid who made the room is the host. The host gets a random **host token** and the server keeps only its hash. With it, the host can remove a player or lock the room, and the server enforces that.
- A removed player still knows the room code. So when the host removes someone, the host's game makes a **new room** with a new code, sends it to the remaining players inside the old room's encryption, and everyone moves over. The removed player is left in an empty room.
- At most 4 players per room.
- No free text, no voice, no pictures.

## 5. Protocol

All traffic is HTTPS and WSS. Outside the home, Cloudflare provides the certificate (6.3). The server allows only the game's own addresses (`https://code.rajeevan.dev`, where GitHub Pages serves it, and `https://rajeevan.github.io`) as a CORS origin. Every request carries `v1` in the path, so the protocol can change later without breaking old games.

CORS: the server answers the browser's `OPTIONS` check for its own origin only, and allows the headers `Authorization`, `If-Match`, `Content-Type`, `X-DI-Device`, `X-DI-Pass` and `X-DI-Work`. No cookies are used anywhere.

### 5.1 Sync (HTTP)

Built in step 1. The exact headers and answers are in [server/README.md](../server/README.md). Blobs travel as raw bytes, and the revision as the `X-DI-Rev` header.

Headers: `Authorization: DI <authKey in base64url>`, `X-DI-Device: <device token>` (3.8), and `If-Match: <rev>` when saving. Creating a record also needs `X-DI-Pass: <family pass>` and `X-DI-Work: <proof of work>` (section 7).

| Request | Answer |
| --- | --- |
| `PUT /v1/sync/{rid}` with no `If-Match` and a blob | `201 {rev: 1}` makes a new record. `409` if it exists already. |
| `GET /v1/sync/{rid}` | `200` with the blob and `X-DI-Rev`, `401` wrong PIN (counted), `401 {reason: "rekeyed"}` old PIN (not counted), `404` none, `429 {retryAfter}` locked |
| `POST /v1/sync/{rid}/devices` with a new device token | `201` adds this device (right `authKey` needed; counted as a PIN try when wrong) |
| `GET /v1/sync/{rid}/devices` | `200 [{n, addedDay}]` |
| `DELETE /v1/sync/{rid}/devices/{n}` | `204` removes a device |
| `PUT /v1/sync/{rid}` with `If-Match: rev` and a blob | `200 {rev}`, or `412 {rev}` when the server has a newer one |
| `POST /v1/sync/{rid}/rekey` with `X-DI-New-Auth` (SHA-256 of the new `authKey`) and the new blob | `200 {rev}` after a PIN change; all other device tokens are removed |
| `DELETE /v1/sync/{rid}` | `204`, the record is gone |
| `GET /v1/work` | `200 {challenge, bits}`, a fresh puzzle for the proof of work, valid for 2 minutes and usable once |
| `POST /v1/invite/redeem` with `{invite, work}` | `200 {pass}`, a family pass for this device. `403` for an unknown, used-up or expired key |
| `GET /v1/health` | `200 ok` |

### 5.2 Rooms (WebSocket)

`wss://dragons.rajeevan.dev/v1/room/{roomId}`. Each frame is binary:

```
client → server:  0x01 JOIN      seat token; plus host-token-hash, family pass, proof of work when the host creates the room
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
- Limits: frames up to 2 KB, 20 frames a second per player, 4 players a room, 2 000 rooms and 2 000 open connections per server, 30 minutes idle and 24 hours at most. A connection that hasn't sent `JOIN` within 10 seconds is closed.
- The seat token is random and stays on the kid's device. The server keeps only its hash. Joining again with it within 2 minutes gives back the same slot, so the others see the same dragon wake up.
- The server sends a WebSocket ping every 30 seconds, so the tunnel doesn't close a quiet connection.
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
PRAGMA secure_delete = ON;   -- deleted data is overwritten, not left in free pages
PRAGMA foreign_keys = ON;

CREATE TABLE sync (
  rid          BLOB    PRIMARY KEY,      -- 16 bytes: SHA-256 of the Sync ID, cut
  auth         BLOB    NOT NULL,         -- 32 bytes: SHA-256(authKey)
  rev          INTEGER NOT NULL,         -- rises with every save
  blob         BLOB    NOT NULL,         -- version ‖ nonce ‖ ciphertext, max 256 KB
  created_day  INTEGER NOT NULL,         -- days since 1970, not the exact time
  touched_day  INTEGER NOT NULL,         -- last read or write, in days
  fails        INTEGER NOT NULL DEFAULT 0,
  locked_until INTEGER NOT NULL DEFAULT 0, -- unix seconds
  prev_auth    BLOB,                     -- old auth hash after a PIN change, kept 30 days to answer "rekeyed"
  prev_until   INTEGER,                  -- day the old hash is dropped
  family_id    INTEGER NOT NULL REFERENCES families(id)  -- which invite made it (7.2)
);

CREATE TABLE devices (                   -- devices that sync a record (3.8), at most 8 per record
  rid          BLOB    NOT NULL REFERENCES sync(rid) ON DELETE CASCADE,
  n            INTEGER NOT NULL,         -- 1, 2, 3 ... shown to the parent
  token        BLOB    NOT NULL UNIQUE,  -- SHA-256 of the device token
  added_day    INTEGER NOT NULL,
  PRIMARY KEY (rid, n)
);

CREATE TABLE families (                  -- one per invite key; nothing about who they are
  id           INTEGER PRIMARY KEY,
  created_day  INTEGER NOT NULL,
  revoked      INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE passes (                    -- one per device that redeemed the invite key
  hash         BLOB    PRIMARY KEY,      -- SHA-256 of the pass
  family_id    INTEGER NOT NULL REFERENCES families(id),
  created_day  INTEGER NOT NULL
);

CREATE TABLE invites (
  hash         BLOB    PRIMARY KEY,      -- SHA-256 of the invite key; the key itself is never stored
  uses_left    INTEGER NOT NULL,         -- devices that can still redeem it (4 at most)
  expires_day  INTEGER NOT NULL,         -- 1 month after it was made; a spent key's row stays so it is never accepted again
  family_id    INTEGER NOT NULL REFERENCES families(id)
);

CREATE TABLE meta (key TEXT PRIMARY KEY, value TEXT NOT NULL);  -- schema version
```

- Times are kept as days on purpose, so the database doesn't show when a child plays.
- A daily job deletes records not touched for 400 days, old auth hashes after 30 days, and spent invite rows after a year (long after they could be used). The parents' area says so.
- **Remove online copy** deletes the record and its devices at once. With `secure_delete` and a checkpoint of the WAL file, nothing is left in the live database. Backups in the volume age out within 14 days, and Proxmox backups when their retention ends (6.3).
- Rooms are not in SQLite.
- No table holds a name, email or note. If the admin wants to remember which family got which key, they keep that list themselves, off the server.

### 6.3 Hosting: at home, behind a Cloudflare tunnel

The server runs in a **Docker container** on a computer at home that is always on (Rajeevan's choice, 2026-12-29). A second container runs `cloudflared`, which makes an outgoing tunnel to Cloudflare, and Cloudflare gives the server a public HTTPS address.

```
kid's phone ──HTTPS/WSS──▶ Cloudflare ──tunnel (outgoing from home)──▶ [cloudflared] ──private Docker network──▶ [dragon-server :8787]
```

`docker-compose.yml`, roughly:

```yaml
services:
  dragon-server:
    image: ghcr.io/rajeevan/dragon-server:1     # static binary on an empty (scratch) image, about 10 MB
    restart: unless-stopped
    user: "10001:10001"                           # not root
    read_only: true                               # only /data can be written
    cap_drop: [ALL]
    security_opt: ["no-new-privileges:true"]
    mem_limit: 128m
    volumes: ["dragon-data:/data"]                # the SQLite file lives here
    environment: { ORIGIN: "https://rajeevan.github.io" }
    healthcheck: { test: ["CMD", "/dragon-server", "health"], interval: 30s }
    networks: [inside]                            # no ports published, and no internet access at all
  cloudflared:
    image: cloudflare/cloudflared:<version>        # pin a version tag; update on purpose
    restart: unless-stopped
    command: tunnel --no-autoupdate run
    environment: { TUNNEL_TOKEN: "${TUNNEL_TOKEN}" }   # from a .env file (mode 600) that is never committed
    cap_drop: [ALL]
    security_opt: ["no-new-privileges:true"]
    networks: [inside, outside]                   # the only container that reaches the internet
networks:
  inside: { internal: true }                      # no route out, no route from the home network
  outside: {}
volumes: { dragon-data: {} }
```

- **No open ports.** The router stays closed, and the home IP address stays hidden. `cloudflared` only makes outgoing connections.
- **HTTPS and WSS for free.** Cloudflare holds the certificate for **`dragons.rajeevan.dev`**. The DNS of `rajeevan.dev` must be on Cloudflare. WebSockets pass through the tunnel.
- **Not reachable at home.** No port is published, so only the `cloudflared` container can reach `dragon-server` on the private Docker network. The `inside` network is `internal`, so `dragon-server` can't reach the internet either. (Sending invite emails later will need a way out, 7.6.) That is why the server can trust the `CF-Connecting-IP` header for the per-IP limits.
- **Setup:** make a tunnel in the Cloudflare dashboard, give it the public hostname `dragons.rajeevan.dev` pointing to `http://dragon-server:8787`, put its token in `.env`, and run `docker compose up -d`. Docker starts both containers again after a reboot.
- **Admin commands** run inside the container, for example `docker compose exec dragon-server /dragon-server invite new`.
- **Build:** GitHub Actions builds a static `musl` binary and a small image for both Intel/AMD and ARM, and pushes it to GitHub's container registry. Updating is `docker compose pull && docker compose up -d`.
- **Backups** (Rajeevan's choice, 2026-12-29): every night the server itself writes a copy with SQLite's online backup (safe while running) to `/data/backups/` inside its volume, and keeps the last 14. Proxmox then backs up the whole machine nightly, so the copies leave the computer that way. `dragon-server backup` makes one by hand.
- Set the Proxmox backup retention to a few weeks at most. A removed family is only really gone once the last backup holding it has expired. A backup holds only ciphertext and hashes, but treat it like the live database.
- **Cloudflare settings:** TLS 1.2 or newer, "Always use HTTPS", HSTS, and no caching on `/v1/*`.
- **Logs:** method, route, status and time only. No IP addresses, `rid`, `roomId` or bodies.
- **When home is offline** (power cut, router restart, internet down): the game keeps working on each device. Sync waits and catches up later. A trip in progress ends, and each kid carries on alone.
- **Bandwidth:** a busy room is about 10 KB a second, which any home upload can handle many times over.

What Cloudflare can see: HTTPS ends at Cloudflare, so Cloudflare sees the requests: IP addresses, the `rid` and `roomId`, the `authKey` and device token headers, and the sizes and times. Cloudflare keeps its own logs, so the privacy note must name it. It still can't read progress or room messages, because those are encrypted on the device. If this matters, a later version can sign each request with the `authKey` instead of sending it.

### 6.4 Footprint (estimates)

| | |
| --- | --- |
| Binary and Docker image | 5 to 10 MB each; the image holds only the binary |
| Memory, idle | 10 to 20 MB |
| Memory per active room | a few KB |
| Database | about 20 to 50 KB per family, so 1 000 families is under 50 MB |
| CPU | close to nothing: hashing and passing bytes |

### 6.5 A family's own server

Anyone can run the same server (the releases in `server/README.md`) at their own address and still play on the public page. The game stays the same page; only the server changes.

- **Choosing it.** The parents' area has a "Server" page. A parent types the address, such as `https://dragons.example.org`. The game checks it first: `GET /v1/health` must answer `ok` to this page, which only works when the server's `ORIGINS` allow the page (the default already allows `https://rajeevan.github.io`). Only `https://` addresses are taken, with an optional port and path; plain `http://` only for `localhost`, because a page on https can't reach anything else. "Use the usual server" goes back to `dragons.rajeevan.dev`.
- **Kept on the device.** The address is in `localStorage` (`dragon-island-server`), only when it isn't the usual one. It is not part of the save, so it doesn't travel with an export.
- **Keys belong to one server.** The invite pass and the Sync ID keys in IndexedDB remember their server. The address can't change while the progress syncs: the parent first stops the online copy on this device. Changing it forgets the invite pass, because a pass only works on the server that gave it; the new server's owner gives a new invite key.
- **Links carry the address.** A room link or a Sync ID link gets `&server=<address>` after the code, only when it isn't the usual server: `…/#room=WXPF…&server=https%3A%2F%2Fdragons.example.org`. So a friend or a second device reaches the same server without typing anything. A typed code uses the device's own address.
- **A stranger's link.** A link that names another server than the device's never connects by itself. The grown-up sum comes first, and then the page shows the address and asks: "This link uses another server … Whoever runs that server can see your IP address." For a room, "Join there" joins that one room on that server and leaves the device's address as it was. For a Sync ID, "Use this server" switches the device to it. The server still can't read the progress or the room messages, because they are locked on the device.
- **Privacy note.** With another server, the privacy text says that Dragon Island doesn't run it and its owner decides what it keeps, and the invite text says to ask whoever runs it.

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
dragon-server invite new                 # one key: up to 4 devices of one family, valid 1 month
dragon-server invite new --uses 2        # fewer devices, never more than 4
dragon-server invite list                # counts only: uses left and expiry
dragon-server family revoke <family id>  # stop a family's passes
dragon-server stats                      # counters only (7.5)
```

The key looks like `INV-7KQM-X2PA-9FDE` (60 random bits). The server stores only its SHA-256 hash, the uses left and the expiry day, with no name or note. The admin sends the key to the parent by any channel they like.

**How the parent uses it.** In the parents' area, the first time on a device, the parent types or pastes the invite key. The game sends it to `POST /v1/invite/redeem` and gets back a **pass** for that device: 32 random bytes, kept on the device next to the sync keys. The server stores only the pass's hash, linked to the family the key was made for.

- A key is for **one family**. It can be redeemed on at most 4 devices within **1 month** of being made. Each device gets its own pass, and all of them belong to the same family.
- A device only needs a pass to **make** a sync record or **host** a room. A second device that just loads the family's progress with the Sync ID and PIN, or joins a friend's room, doesn't use up the key.
- After that it is spent for good: a key that is used up or older than a month is refused, and a spent key can never be used again by anyone. The server keeps the hash of a spent key, so it stays refused.
- A family that needs a fifth device, or comes back later, asks the admin for a new key.
- The pass is sent when a sync record or a room is made. Everyday saving and loading use the `authKey` as before, so a revoked pass stops new records and rooms but does not lock a family out of progress they already have.
- The admin can revoke a family. Records made by a revoked family can then be deleted with one command, if it was abused.
- Wrong invite keys count toward the per-IP limit (10 tries an hour).

**Why a pass and not the key itself:** the key is short-lived and may sit in a chat message. The pass never leaves the device, so a leaked key stops working after its uses or days, and a family can be revoked without touching the key list.

### 7.3 Limit the volume

- Per IP address, in memory only: 30 sync requests a minute, 10 new records or rooms an hour, 10 invite tries an hour, and 4 open WebSockets. The table of IP counters has a fixed size (oldest dropped first), so a flood of addresses can't fill the memory.
- Every request has a 10-second timeout, and bodies over the size caps are cut off before they are read.
- Per room: at most 4 players and 20 frames a second per player. A player that goes over is disconnected.
- Per record: the PIN lock from 3.4.

### 7.4 Light gatekeeping

- **Origin check:** the server only accepts requests and WebSocket upgrades with `Origin: https://code.rajeevan.dev` or `https://rajeevan.github.io` (plus `http://localhost` when testing). That stops other websites from using the server in a visitor's browser. It doesn't stop scripts, which is what the invite key is for.
- **Proof of work:** making a sync record, redeeming an invite key and creating a room each need a small puzzle. The game fetches a challenge from `GET /v1/work` and looks for a number so that `SHA-256(challenge ‖ number)` starts with about 18 zero bits. That takes about half a second on a phone, in a Web Worker so the game doesn't freeze. The server checks it with one hash. The challenge is signed by the server (HMAC with a secret in memory) and carries its expiry, so the server doesn't store it, and used challenges are remembered for 2 minutes so each one works only once. It only matters for mass abuse, so the difficulty can be raised when needed.

### 7.5 Infrastructure

- The Cloudflare tunnel (6.3) hides the home address and absorbs floods before they reach home. Cloudflare's free plan also has simple rate-limiting and firewall rules, which can block a bad IP before it uses the home connection.
- **Alerts without personal data:** the server keeps counters only (requests, refusals by reason, rooms, database size) which the admin reads with `dragon-server stats` inside the container. There is no admin route on the internet. A simple cron job on the home computer can run it and ping the admin when refusals jump or the database nears its cap.

### 7.6 Later: invite keys by email

Rajeevan wants both: keys made by hand now, and automatic keys by email as a later step. With email, a parent types an email address and gets an invite key automatically. An email address is personal data, so this needs care:

- **Keep it apart.** The email is used only to send the key. It is never linked to the key's hash, the family pass, a sync record or a room. After sending, the server forgets the address.
- **Store as little as possible.** To stop the same address asking again and again, keep only `HMAC(server secret, lowercase email)` and the day, and delete it after 30 days.
- **Ask clearly.** The form says what the email is for, that it is deleted after sending, and links to a short privacy note. Only a parent should do this, behind the parents' lock.
- **Who sends it.** Sending needs a mail service (for example a transactional email provider). That service then handles the address too, so pick one in the EU with a data processing agreement, and don't let it keep the mail longer than needed.
- **Allow-list option.** If it should stay limited to families you know, the admin can add allowed addresses or domains, and others get no key.
- **Abuse.** The same limits apply: proof of work, a per-IP limit, and at most one key a day per address.
- Under GDPR this makes the admin a data controller for those emails, even if only briefly. That needs a privacy note and a way to ask for deletion. This is not legal advice.

### 7.7 Privacy note

Before the server goes online, the game needs a short privacy note in the parents' area, in English, Dutch and German. It says:

- what is sent and when: only after a parent turns on sync or playing together
- what the server keeps: encrypted progress, hashes, device dates, and nothing that names a child or family
- what friends' games get in a trip: the dragon's name and look, the newest island reached, and the sums shown in boss turns and "Ask a friend"
- who handles the data: the home server run by the admin, and Cloudflare, which sees IP addresses
- how long: 400 days unused, backups 14 days plus the Proxmox retention, rooms at most 24 hours
- how to remove it: **Remove online copy**, or ask the admin
- who to contact: **Rajeevan, dragonisland@rajeevan.nl**

Rajeevan, as the admin, is the data controller under GDPR. This is not legal advice.

## 8. Order of work

1. **Server, sync part:** the routes in 5.1, the schema, the limits, invite keys and family passes (section 7), and tests. Run it locally.
2. **Game, sync part:** `src/vault.js`, `serverStore`, the proof of work, and the screens in the parents' area, including "enter invite key". Test two browsers against the local server.
3. **Server, rooms:** the WebSocket relay in 5.2.
4. **Game, together:** the camp, drawing other dragons, the messages in 4.8 with the leader, stickers, and waiting for each other at a stop.
5. **Co-op extras:** fighting a boss together, Ask a friend (4.3), the friendly monster's practice sums during a trip (4.4), and a shared reward at the end of an island.
6. Build the Docker image, run it at home with the tunnel, then test on real phones over Wi-Fi and mobile data.
7. Write the privacy note (7.7) before the first family uses it.

**Status (2026-12-30):** steps 1 to 5 are built: the boss together, Ask a friend, and the friendly monster's practice sums during a trip (only for a child who reached the next island, so no sums come from ahead of the child). The shared reward at the end of an island is the boss's small present. Steps 6 and 7 are for the owner.

**Tests that must exist** before it goes online: wrong PIN counting and the lock; a locked record still syncs on known devices; a PIN change shuts out old devices without locking; rollback and swapped blobs are refused by the game; invite keys can't be reused or redeemed past 4 devices or 1 month; room limits, kick and room move; the Origin check; and malformed or oversized frames.

## 9. Risks

| Risk | What we do |
| --- | --- |
| A device is lost or stolen | The parent changes the PIN or removes that device (3.7, 3.8). |
| A parent loses the Sync ID or PIN | Nothing can be recovered, by design. The game shows the code clearly, offers QR and copy, and the file export stays as a backup. |
| Database stolen | Useless without the Sync ID. Only ciphertext and hashes are inside. |
| Database **and** a Sync ID leak | The PIN can then be guessed offline. PINs are at least 6 digits, and 8 are suggested. |
| The server itself is taken over | It still can't read progress or rooms, and it can't hand out old progress without the game noticing (3.5). The game is served by GitHub Pages, not by this server, so a taken-over server cannot change the game's code to steal keys. Keep it that way. |
| The game's code is changed (GitHub account, a bad npm package) | This is the one way to steal keys. Use two-factor sign-in on GitHub, protect `main`, keep the game's few dependencies pinned in `package-lock.json`, and keep the strict CSP (3.3). |
| Server or Cloudflare finds a room's code from its id | Not possible in time: the id comes from a 100 000-round step over a 60-bit code (4.9). |
| A removed player comes back with the old code | The room moves to a new code when someone is removed (4.12), and rooms lock at "Let's go!" (4.1). |
| Someone with the Sync ID locks a family out by guessing | The lock only stops devices without a device token (3.4). |
| Someone in a room pretends to be another kid | Acceptable for friends. Signing per player can be added later. |
| A modified client sends rude or broken data | No free text, and every field is checked against known values. |
| The server sees metadata | IP addresses while connected, times, and how many kids are in a room. Message sizes are padded (4.11). Nothing is written to disk by the server, but Cloudflare logs requests (6.3). |
| Privacy rules (GDPR) | No names or accounts, and progress is encrypted. IP addresses (here and at Cloudflare) still count as personal data, so a privacy note is needed before launch (7.7). This is not legal advice. |
| Server costs or attacks | Invite keys, limits per IP and per room, size caps, proof of work, the Cloudflare tunnel, and hard caps on rooms and database size (section 7). Sync and play stop gracefully when the server is down. |
| An invite key or a device pass leaks | Keys run out after their uses or 1 month. A family can be revoked with one command, which stops new records and rooms for it. |
| Someone copies the game page to use the server | The Origin check stops other websites in browsers. Scripts still need an invite key. |
| Home is offline or the computer breaks | Sync and trips pause, the game keeps working alone. Nightly backups in the volume, and Proxmox backs up the machine. |
| Cloudflare sees requests in plain HTTP behind its HTTPS | Contents stay encrypted on the device. Later, sign requests instead of sending the `authKey`. |
| A kid feels slow or left out in a group | Nobody sees wrong picks or the report, there is no timer, and everyone waits for each other (4.3, 4.4). |
| Two devices save at once | `rev` check, then "newest wins" with the player asked, as today. A merge per sum later. |

## 10. Decisions and open questions

**Decided by Rajeevan (2026-12-29)**

| Question | Decision |
| --- | --- |
| Rewards in a trip | Small: the together reward in 4.5 |
| Which island | Only islands every kid has reached (4.2) |
| Waiting | Everyone waits at each stop |
| Helping a stuck friend | An **Ask a friend** button. One other friend gets a prompt to answer. The button shows after the first wrong pick, at most 2 asks per stop, a helped sum pays nothing and comes back sooner, and a friend who answers right gets a small reward (4.3) |
| Friendly monster and boss | No skipping. Everyone waits for the boss, which asks 3 questions per kid in turns, at each kid's level, shown to all (4.4) |
| Names | Only the dragon's name is shown |
| Group size | At most 4 kids |
| PIN | At least 6 digits |
| Sync ID | 20 characters, with QR code and link |
| Invite keys | One family, at most 4 devices, valid 1 month, never reused (7.2) |
| Emails | Both: hand-made keys now, email keys later (7.6) |
| Address and hosting | `dragons.rajeevan.dev`, in a Docker container at home behind a Cloudflare tunnel (6.3) |
| The claude.ai test page | Sync and playing together only need to work on the public GitHub Pages version |
| Letting friends in | The room is private, so the automatic lock at "Let's go!" is enough. No approval per friend. |
| Privacy note contact | Rajeevan, dragonisland@rajeevan.nl (7.7) |
| Backups | Nightly into `/data/backups/` in the Docker volume, 14 kept; Proxmox backs up the machine nightly (6.3) |

**Still open**

Nothing at the moment. The plan is ready to build from, in the order of section 8.

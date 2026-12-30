# dragon-server

The small server for Dragon Island. The design is in [docs/server-plan.md](../docs/server-plan.md).

**Built so far:** step 1, the server's sync part (encrypted progress, devices, PIN lock, PIN change, invite keys, proof of work, the Origin check, limits per address, admin commands, the nightly clean-up and backup), and step 2, the game's side (`src/vault.js`, `src/cloud.js`, and "Keep progress safe online" in the parents' area).
Step 3, the room relay for playing together (`src/rooms.rs`), and step 4, playing together in the game (`src/room.js`, `src/together.js`, "Play together" in the parents' area), are built too.
Step 5, the boss together and Ask a friend, is in the game too.

`test/e2e/cloud.mjs` and `test/e2e/together.mjs` run the game's sync and room code against a running server; how to start it is at the top of those files.

It is about 4 MB as a Docker image and uses a few MB of memory. It never sees anything it can read: the game encrypts on the device.

## Run it at home

Needs Docker with Compose, and a Cloudflare account that holds the DNS for `rajeevan.dev`.

1. In the Cloudflare dashboard, make a tunnel of type `cloudflared` (it is under Zero Trust, in the Networks part). Copy its token.
2. Give the tunnel a public hostname: `dragons.rajeevan.dev` → service `http://dragon-server:8787`.
3. Next to `docker-compose.yml`, make a file `.env` with one line, and keep it private (`chmod 600 .env`):
   ```
   TUNNEL_TOKEN=<the token>
   ```
4. Start it: `docker compose up -d --build`
5. Check it: `curl https://dragons.rajeevan.dev/v1/health` answers `ok`.

Nothing is published on the home network. Only the `cloudflared` container can reach the server, and the server itself has no internet access.

In Cloudflare, also turn on "Always use HTTPS", a minimum TLS version of 1.2, and HSTS for `rajeevan.dev`.

**Update:** `git pull && docker compose up -d --build`. Or use the image from GitHub (see `docker-compose.yml`); a tag such as `server-v0.1.0` builds it.

## Admin commands

Run inside the container:

```sh
docker compose exec dragon-server /dragon-server invite new            # a key for one family: 4 devices, 1 month
docker compose exec dragon-server /dragon-server invite new --uses 2   # fewer devices
docker compose exec dragon-server /dragon-server invite list           # family, uses left, valid until, records
docker compose exec dragon-server /dragon-server family revoke 3       # no new records or rooms for family 3
docker compose exec dragon-server /dragon-server family purge 3        # delete everything family 3 made
docker compose exec dragon-server /dragon-server stats                 # counters only
docker compose exec dragon-server /dragon-server backup                # a backup now
```

An invite key is shown only once, when it is made. The server keeps only its hash, and no name or note. If you want to remember which family got which key, keep that list yourself.

## Data and backups

Everything is in the `dragon-data` volume: `dragon.db` and `backups/`. Every day the server deletes records unused for 400 days, writes a backup to `backups/dragon-<date>.db`, and keeps the last 14. Proxmox backs up the machine; keep its retention to a few weeks, so removed families are really gone.

## Settings

| Variable | Default | |
| --- | --- | --- |
| `ORIGINS` | `https://rajeevan.github.io` | web addresses allowed to use the server, comma separated |
| `POW_BITS` | `18` | proof-of-work difficulty, about half a second on a phone |
| `TRUST_CF` | `1` | read the visitor's address from Cloudflare's header; only safe behind the tunnel |
| `DATA_DIR` | `/data` | |
| `PORT` | `8787` | |
| `RUST_LOG` | `info` | logs never hold addresses, ids or bodies |

## For the game: the sync API

All requests need `Origin: https://rajeevan.github.io`. Keys and tokens are 32 bytes in base64url without padding. A record id (`rid`) is 16 bytes, also base64url. How the game makes them is in section 3 of the plan.

| Request | Headers | Answer |
| --- | --- | --- |
| `GET /v1/work` | | `{challenge, bits}`. Find a number `n` so that SHA-256 of `challenge.n` starts with `bits` zero bits. Send `challenge.n`. |
| `POST /v1/invite/redeem` | JSON `{invite, work}` | `{pass}` for this device, or `403` |
| `PUT /v1/sync/{rid}` (new) | `Authorization: DI <authKey>`, `X-DI-Device`, `X-DI-Pass`, `X-DI-Work`; body: the blob | `201`, `X-DI-Rev: 1`. `409` if it exists |
| `GET /v1/sync/{rid}` | `Authorization`, `X-DI-Device` | `200`, body: the blob, `X-DI-Rev` |
| `PUT /v1/sync/{rid}` (save) | `Authorization`, `X-DI-Device`, `If-Match: <rev>`; body: the blob | `200`, new `X-DI-Rev`. `412` with the current `X-DI-Rev` if there is a newer copy |
| `POST /v1/sync/{rid}/devices` | `Authorization`, `X-DI-Device` (new) | `201 {n}`. `409` when it has 8 |
| `GET /v1/sync/{rid}/devices` | `Authorization`, `X-DI-Device` | `[{n, addedDay}]` |
| `DELETE /v1/sync/{rid}/devices/{n}` | `Authorization`, `X-DI-Device` | `204` |
| `POST /v1/sync/{rid}/rekey` | `Authorization` (old key), `X-DI-Device`, `If-Match`, `X-DI-New-Auth: <SHA-256 of the new authKey>`; body: the new blob | `200`, new `X-DI-Rev`. Other devices are removed |
| `DELETE /v1/sync/{rid}` | `Authorization`, `X-DI-Device` | `204` |
| `GET /v1/health` | | `ok` |

Refusals are JSON: `401 {reason: "wrong"}` (counted), `401 {reason: "rekeyed"}` (PIN changed, not counted), `403 {reason: "device"}` (add this device first), `429 {retryAfter}` (locked or too many requests), `413` (blob over 256 KB).

## For the game: rooms

`GET /v1/room/{roomId}` opens a WebSocket (`wss://dragons.rajeevan.dev/v1/room/…`); `roomId` is 16 bytes in base64url. Rooms live only in memory and the server can't read what passes through: the games lock every message with the room key. Frames are binary; the first byte says what it is.

| From | Frame | Meaning |
| --- | --- | --- |
| game | `01` seat token (32) | join a room that exists. The same seat token gets the same seat back within 2 minutes |
| game | `01` seat token ‖ SHA-256 of host token (32) ‖ pass (32) ‖ work | make the room, as its host |
| game | `02` message (at most 2 KB) | to everyone else in the room |
| game | `03` host token ‖ slot | remove a player |
| game | `04` host token / `05` host token | lock (nobody new) / open |
| server | `81` slot ‖ here (bits) ‖ asleep (bits) ‖ locked | welcome |
| server | `82` slot ‖ message | from that player |
| server | `83` / `84` / `86` / `87` slot | joined / left / asleep / awake again |
| server | `85` reason | the end: 1 full, 2 locked, 3 removed, 4 ended, 5 no such room, 6 refused, 7 too fast, 8 busy |

Limits: 4 players a room, JOIN within 10 seconds, 20 frames a second, 4 connections per address, 2,000 rooms and connections, 20 joins of missing rooms an hour per address. A room ends 30 minutes after everyone left, or after a day.

## Develop

```sh
cd server
cargo test
DATA_DIR=/tmp/dragon ORIGINS=http://localhost:8000 TRUST_CF=0 cargo run
```

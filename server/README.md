# dragon-server

The small server for Dragon Island. The design is in [docs/server-plan.md](../docs/server-plan.md).

**Built so far:** step 1, the server's sync part (encrypted progress, devices, PIN lock, PIN change, invite keys, proof of work, the Origin check, limits per address, admin commands, the nightly clean-up and backup), and step 2, the game's side (`src/vault.js`, `src/cloud.js`, and "Keep progress safe online" in the parents' area).
Step 3, the room relay for playing together (`src/rooms.rs`), and step 4, playing together in the game (`src/room.js`, `src/together.js`, "Play together" in the parents' area), are built too.
Step 5, the boss together and Ask a friend, is in the game too.

`test/e2e/cloud.mjs` and `test/e2e/together.mjs` run the game's sync and room code against a running server; how to start it is at the top of those files.

It is about 4 MB as a Docker image and uses a few MB of memory. It never sees anything it can read: the game encrypts on the device.

## Get it

A tag such as `server-v0.1.0` (only the owner makes tags) builds the server ready to run, for Intel/AMD (`x86_64`) and ARM (`aarch64`, such as a Raspberry Pi):

- the Docker image `ghcr.io/rajeevan/dragon-server:0.1.0`, also as `:0` for the newest 0.x;
- a GitHub release "Server 0.1.0" with `dragon-server-0.1.0-linux-x86_64.tar.gz` and `…-aarch64.tar.gz`: the binary (one static file, about 3 MB, nothing else needed), `dragon-server.service`, `docker-compose.yml`, this README, and `SHA256SUMS`.

The tag can be made on its own (`git tag server-v0.1.0 && git push origin server-v0.1.0`) or on GitHub together with a new release named after it: the workflow then adds its files to that release, and keeps its text if it has any. To build a tag again, run the "Server" workflow by hand (Actions, Run workflow) and pick the tag.

If `docker compose pull` asks for a login, the image is still private: on GitHub, open the repository's package `dragon-server`, then Package settings, and change its visibility to public (once).

Either way the server is reached from outside only through a Cloudflare tunnel. Needs a Cloudflare account that holds the DNS for `rajeevan.dev`.

1. In the Cloudflare dashboard, make a tunnel of type `cloudflared` (it is under Zero Trust, in the Networks part). Copy its token.
2. Give the tunnel a public hostname `dragons.rajeevan.dev`. Its service is `http://dragon-server:8787` with Docker, or `http://localhost:8787` with the service.
3. In Cloudflare, also turn on "Always use HTTPS", a minimum TLS version of 1.2, and HSTS for `rajeevan.dev`.

## Run it with Docker Compose

Needs Docker with Compose.

1. Put `docker-compose.yml` in a folder of its own (from the repository or the release).
2. Next to it, make a file `.env`, and keep it private (`chmod 600 .env`). The second line is for the admin page; leave it out to keep the page off (see "Admin page" below):
   ```
   TUNNEL_TOKEN=<the token>
   ADMIN_TOKEN=<a long random token>
   ```
3. Start it: `docker compose up -d`
4. Check it: `docker compose ps` shows `healthy`, and `curl https://dragons.rajeevan.dev/v1/health` answers `ok`.

If Docker runs inside a Proxmox LXC container, it can't limit memory there, so `docker-compose.yml` sets no memory limit. On a VM or a normal Linux machine you can turn on the `mem_limit` line.

Only the admin page's port 8788 is published on the home network. The tunnel reaches only port 8787. The `home` network that publishes it also gives the container a way out to the internet; the server itself never connects anywhere. To publish the admin port on one address of the machine only, write `"192.168.1.10:8788:8788"` in `docker-compose.yml`.

**Update:** `docker compose pull && docker compose up -d`. To build from the source instead, swap the `image:` line for `build: .` in `docker-compose.yml`, and use `git pull && docker compose up -d --build`.

## Run it as a service (systemd)

For a Linux machine or container without Docker (Debian, Ubuntu and the like). Run as root, with the archive that fits the machine (`uname -m` says `x86_64` or `aarch64`):

```sh
sha256sum -c SHA256SUMS --ignore-missing      # with SHA256SUMS downloaded next to the archive
tar -xzf dragon-server-0.1.0-linux-x86_64.tar.gz && cd dragon-server-0.1.0-linux-x86_64
install -m 755 dragon-server /usr/local/bin/
useradd --system --home-dir /var/lib/dragon-server --shell /usr/sbin/nologin dragon
install -m 644 dragon-server.service /etc/systemd/system/
systemctl daemon-reload && systemctl enable --now dragon-server
/usr/local/bin/dragon-server health && echo ok
```

The service listens only on `127.0.0.1:8787`, runs as the user `dragon` with almost no rights, and keeps its data in `/var/lib/dragon-server`. Other settings (the table below) go in `/etc/dragon-server.env`, one `NAME=value` per line, then `systemctl restart dragon-server`.

Then run the tunnel on the same machine, as Cloudflare's own service: install `cloudflared` from Cloudflare's package repository, and run `cloudflared service install <the token>`. Keep port 8787 closed in the firewall; the tunnel connects from inside.

- Logs: `journalctl -u dragon-server`
- **Update:** put the new binary in `/usr/local/bin/`, then `systemctl restart dragon-server`.

## Admin page

A small web page for the invite keys, the families, the stats and a backup now. It runs on its own port (8788) and is off until `ADMIN_TOKEN` is set when the server starts. That token is the login.

1. Make a token: `docker run --rm ghcr.io/rajeevan/dragon-server:0 admin token` (or `dragon-server admin token`). It must be at least 16 characters.
2. Put it in `.env` as `ADMIN_TOKEN=…` (Docker), or in `/etc/dragon-server.env` (the service), and restart the server.
3. Open `http://<the machine's address>:8788` on the home network and give the token.

- The page works only on the home network. The tunnel routes to port 8787 alone, and the page refuses anything that came through Cloudflare, even if a route to 8788 were added by mistake. Don't add one.
- With the service, the page listens on 127.0.0.1 like the server. To reach it from other computers at home, add `ADMIN_HOST=0.0.0.0` (or the machine's home address) to `/etc/dragon-server.env`.
- Five wrong tokens in a row make every login wait a minute. The page keeps the token only in its browser tab. It goes over plain HTTP on the home network, so use it from a network you trust, and change the token if it may have leaked.
- Deleting a family's records works only after revoking it, so one tap can't delete a family that's still in use.

## Admin commands

With Docker Compose, run them inside the container:

```sh
docker compose exec dragon-server /dragon-server invite new            # a key for one family: 4 devices, 1 month
docker compose exec dragon-server /dragon-server invite new --uses 2   # fewer devices
docker compose exec dragon-server /dragon-server invite list           # family, uses left, valid until, records
docker compose exec dragon-server /dragon-server family revoke 3       # no new records or rooms for family 3
docker compose exec dragon-server /dragon-server family purge 3        # delete everything family 3 made
docker compose exec dragon-server /dragon-server stats                 # counters only
docker compose exec dragon-server /dragon-server backup                # a backup now
```

With the service, run them as root through its user, so the files keep the right owner:

```sh
runuser -u dragon -- env DATA_DIR=/var/lib/dragon-server /usr/local/bin/dragon-server invite new   # and the same for the others
```

An invite key is shown only once, when it is made. The server keeps only its hash, and no name or note. If you want to remember which family got which key, keep that list yourself.

## Data and backups

Everything is in the `dragon-data` volume with Docker, or in `/var/lib/dragon-server` with the service: `dragon.db` and `backups/`. Every day the server deletes records unused for 400 days, writes a backup to `backups/dragon-<date>.db`, and keeps the last 14. Proxmox backs up the machine; keep its retention to a few weeks, so removed families are really gone.

## Settings

| Variable | Default | |
| --- | --- | --- |
| `ORIGINS` | `https://code.rajeevan.dev,https://rajeevan.github.io` | web addresses where the game runs, comma separated. Only the scheme and host count: `https://code.rajeevan.dev/` and `…/Dragon-Island/` mean the same |
| `POW_BITS` | `18` | proof-of-work difficulty, about half a second on a phone |
| `TRUST_CF` | `1` | read the visitor's address from Cloudflare's header; only safe behind the tunnel |
| `DATA_DIR` | `/data` | |
| `HOST` | `0.0.0.0` | the address to listen on; the service sets `127.0.0.1` |
| `PORT` | `8787` | |
| `ADMIN_TOKEN` | empty: off | turns on the admin page; at least 16 characters |
| `ADMIN_PORT` | `8788` | the admin page's port |
| `ADMIN_HOST` | as `HOST` | the address the admin page listens on |
| `RUST_LOG` | `info` | logs never hold addresses, ids or bodies |

## Your own server for the public game

Anyone can run this server at their own address and use it from the public page, https://code.rajeevan.dev/Dragon-Island/ (GitHub's address https://rajeevan.github.io/Dragon-Island/ sends browsers there).

1. Run it as above, reachable over HTTPS (a Cloudflare tunnel, or any reverse proxy that passes WebSockets). The default `ORIGINS` already allows the public page.
2. In the game: For parents, "Server", type the address (such as `https://dragons.example.org`) and tap "Check and use". The game checks `/v1/health` first.
3. Make invite keys with the admin commands and give them to the families that use your server.

Room links and Sync ID links then carry the address (`&server=…`), so friends and other devices reach the same server. Before a device uses a server from someone else's link, a grown-up sees the address and decides. More in section 6.5 of the plan.

## For the game: the sync API

All requests need an `Origin` from `ORIGINS`, such as `https://code.rajeevan.dev`. Keys and tokens are 32 bytes in base64url without padding. A record id (`rid`) is 16 bytes, also base64url. How the game makes them is in section 3 of the plan.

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

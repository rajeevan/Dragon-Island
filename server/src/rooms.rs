//! Rooms for playing together (docs/server-plan.md, sections 4 and 5.2). The server only passes on what it can't read:
//! every message is locked by the games with the room key, which the server never sees. Rooms live only in memory.
//!
//! Frames are binary. The first byte says what it is.
//!
//! ```text
//! game → server   0x01 JOIN   seat token (32)                                                  join a room that exists
//!                 0x01 JOIN   seat token (32) ‖ host token hash (32) ‖ pass (32) ‖ work (text)  make it, as its host
//!                 0x02 SEND   ciphertext (at most 2 KB)                                         to everyone else in the room
//!                 0x03 KICK   host token (32) ‖ slot (1)
//!                 0x04 LOCK   host token (32)                                                   no new players
//!                 0x05 OPEN   host token (32)                                                   new players welcome again
//! server → game   0x81 WELCOME  your slot ‖ slots here (bits) ‖ slots asleep (bits) ‖ locked (0/1)
//!                 0x82 DATA     slot ‖ ciphertext
//!                 0x83 JOINED   slot          0x84 LEFT    slot
//!                 0x86 ASLEEP   slot          0x87 AWAKE   slot
//!                 0x85 CLOSED   reason: 1 full, 2 locked, 3 removed, 4 ended, 5 no such room, 6 refused, 7 too fast, 8 busy
//! ```
use crate::{db, guard::Counters, guard::Limit, util::sha256, App, ClientIp, Shared};
use axum::{
    extract::{
        ws::{Message, WebSocket, WebSocketUpgrade},
        Path, State,
    },
    response::{IntoResponse, Response},
};
use std::{
    collections::HashMap,
    net::IpAddr,
    sync::Mutex,
    time::{Duration, Instant},
};
use subtle::ConstantTimeEq;
use tokio::sync::mpsc;

pub const PLAYERS: usize = 4;
pub const MAX_ROOMS: usize = 2_000;
pub const MAX_CONNECTIONS: usize = 2_000;
pub const MAX_FRAME: usize = 2_048;
pub const PER_ADDRESS: usize = 4;
/// Frames a second a player may send.
const RATE: u32 = 20;
/// A seat is kept this long after its game drops out, so it can come back as the same dragon.
pub const SEAT_KEPT: Duration = Duration::from_secs(120);
/// A room with nobody connected ends after this long, and any room after a day.
pub const IDLE: Duration = Duration::from_secs(30 * 60);
pub const LONGEST: Duration = Duration::from_secs(24 * 3600);
/// A game must say JOIN this soon after connecting.
const HELLO: Duration = Duration::from_secs(10);
const PING: Duration = Duration::from_secs(30);

pub mod close {
    pub const FULL: u8 = 1;
    pub const LOCKED: u8 = 2;
    pub const REMOVED: u8 = 3;
    pub const ENDED: u8 = 4;
    pub const NO_ROOM: u8 = 5;
    pub const REFUSED: u8 = 6;
    pub const TOO_FAST: u8 = 7;
    pub const BUSY: u8 = 8;
}

struct Seat {
    token: [u8; 32],
    /// Where to send frames for this player; None while asleep.
    tx: Option<mpsc::Sender<Vec<u8>>>,
    conn: u64,
    asleep_since: Option<Instant>,
}

struct Room {
    host: [u8; 32],
    locked: bool,
    made: Instant,
    /// When the last player dropped out, while nobody is connected.
    empty_since: Option<Instant>,
    seats: [Option<Seat>; PLAYERS],
}

impl Room {
    fn bits(&self, f: impl Fn(&Seat) -> bool) -> u8 {
        self.seats.iter().enumerate().filter_map(|(i, s)| s.as_ref().filter(|s| f(s)).map(|_| 1u8 << i)).fold(0, |a, b| a | b)
    }
    /// Sends a frame to everyone connected, except `skip`.
    fn tell(&self, frame: &[u8], skip: Option<usize>) {
        for (i, seat) in self.seats.iter().enumerate() {
            if Some(i) == skip {
                continue;
            }
            if let Some(tx) = seat.as_ref().and_then(|s| s.tx.as_ref()) {
                let _ = tx.try_send(frame.to_vec()); // a game that can't keep up misses a frame; poses come again soon
            }
        }
    }
    fn host_ok(&self, token: &[u8]) -> bool {
        token.len() == 32 && bool::from(sha256(token).ct_eq(&self.host))
    }
}

#[derive(Default)]
pub struct Rooms {
    rooms: Mutex<HashMap<[u8; 16], Room>>,
    open: Mutex<(usize, HashMap<IpAddr, usize>)>,
    next_conn: Mutex<u64>,
}

/// Counts an open connection per address, and lets go when dropped.
struct Ticket<'a> {
    rooms: &'a Rooms,
    ip: IpAddr,
}

impl Drop for Ticket<'_> {
    fn drop(&mut self) {
        let mut open = self.rooms.open.lock().unwrap_or_else(|e| e.into_inner());
        open.0 = open.0.saturating_sub(1);
        if let Some(n) = open.1.get_mut(&self.ip) {
            *n -= 1;
            if *n == 0 {
                open.1.remove(&self.ip);
            }
        }
    }
}

impl Rooms {
    fn rooms(&self) -> std::sync::MutexGuard<'_, HashMap<[u8; 16], Room>> {
        self.rooms.lock().unwrap_or_else(|e| e.into_inner())
    }

    fn ticket(&self, ip: IpAddr) -> Option<Ticket<'_>> {
        let mut open = self.open.lock().unwrap_or_else(|e| e.into_inner());
        if open.0 >= MAX_CONNECTIONS || open.1.get(&ip).copied().unwrap_or(0) >= PER_ADDRESS {
            return None;
        }
        open.0 += 1;
        *open.1.entry(ip).or_default() += 1;
        Some(Ticket { rooms: self, ip })
    }

    pub fn count(&self) -> (usize, usize) {
        let rooms = self.rooms();
        (rooms.len(), self.open.lock().map(|o| o.0).unwrap_or(0))
    }

    /// Ends rooms that are idle or a day old, and lets sleeping seats go after two minutes.
    pub fn sweep(&self) {
        let now = Instant::now();
        let mut rooms = self.rooms();
        rooms.retain(|_, room| {
            for i in 0..PLAYERS {
                if room.seats[i].as_ref().and_then(|s| s.asleep_since).is_some_and(|t| now - t >= SEAT_KEPT) {
                    room.seats[i] = None;
                    room.tell(&[0x84, i as u8], None);
                }
            }
            let ended = now - room.made >= LONGEST || room.empty_since.is_some_and(|t| now - t >= IDLE);
            if ended {
                room.tell(&[0x85, close::ENDED], None);
            }
            !ended
        });
    }
}

pub async fn upgrade(State(app): State<Shared>, ClientIp(ip): ClientIp, Path(room): Path<String>, ws: WebSocketUpgrade) -> Response {
    let Some(id) = crate::util::unb64(&room, 16).and_then(|v| <[u8; 16]>::try_from(v).ok()) else {
        return crate::Fail::NotFound.into_response();
    };
    ws.max_message_size(MAX_FRAME + 512).max_frame_size(MAX_FRAME + 512).on_upgrade(move |socket| async move { play(app, ip, id, socket).await })
}

async fn shut(socket: &mut WebSocket, reason: u8) {
    let _ = socket.send(Message::Binary(vec![0x85, reason].into())).await;
    let _ = socket.send(Message::Close(None)).await;
}

/// What a JOIN asks for.
struct Join {
    seat: [u8; 32],
    create: Option<([u8; 32], [u8; 32], String)>,
}

fn read_join(frame: &[u8]) -> Option<Join> {
    if frame.first() != Some(&0x01) || frame.len() < 33 {
        return None;
    }
    let seat: [u8; 32] = frame[1..33].try_into().ok()?;
    if frame.len() == 33 {
        return Some(Join { seat, create: None });
    }
    if frame.len() < 97 {
        return None;
    }
    let host: [u8; 32] = frame[33..65].try_into().ok()?;
    let pass: [u8; 32] = frame[65..97].try_into().ok()?;
    let work = std::str::from_utf8(&frame[97..]).ok()?.to_string();
    Some(Join { seat, create: Some((host, pass, work)) })
}

/// Seats a player, making the room first when the host asks. Returns the slot, or the reason to refuse.
fn seat(app: &App, ip: IpAddr, id: [u8; 16], join: &Join, tx: mpsc::Sender<Vec<u8>>, conn: u64) -> Result<usize, u8> {
    let rooms_ref = &app.rooms;
    let mut rooms = rooms_ref.rooms();
    if !rooms.contains_key(&id) {
        let Some((host, pass, work)) = &join.create else {
            drop(rooms);
            if !app.limits.allow(ip, Limit::Join) {
                Counters::add(&app.counters.refused_limit);
            }
            return Err(close::NO_ROOM);
        };
        if rooms.len() >= MAX_ROOMS {
            return Err(close::BUSY);
        }
        if !app.limits.allow(ip, Limit::Create) {
            Counters::add(&app.counters.refused_limit);
            return Err(close::BUSY);
        }
        if !app.work.check(work) {
            Counters::add(&app.counters.refused_work);
            return Err(close::REFUSED);
        }
        let family = {
            let conn = app.db.lock().unwrap_or_else(|e| e.into_inner());
            db::pass_family(&conn, pass).ok().flatten()
        };
        if family.is_none() {
            return Err(close::REFUSED);
        }
        rooms.insert(id, Room { host: *host, locked: false, made: Instant::now(), empty_since: None, seats: Default::default() });
        Counters::add(&app.counters.rooms_made);
    }
    let room = rooms.get_mut(&id).expect("just made or found");
    let token = sha256(&join.seat);
    let slot = match room.seats.iter().position(|s| s.as_ref().is_some_and(|s| bool::from(s.token.ct_eq(&token)))) {
        Some(i) => i,
        None if room.locked => return Err(close::LOCKED),
        None => room.seats.iter().position(Option::is_none).ok_or(close::FULL)?,
    };
    let woke = room.seats[slot].is_some();
    if let Some(old) = room.seats[slot].as_ref().and_then(|s| s.tx.clone()) {
        let _ = old.try_send(vec![0x85, close::REMOVED]); // the same player connected again: the old connection goes
    }
    room.seats[slot] = Some(Seat { token, tx: Some(tx), conn, asleep_since: None });
    room.empty_since = None;
    room.tell(&[if woke { 0x87 } else { 0x83 }, slot as u8], Some(slot));
    let here = room.bits(|_| true);
    let asleep = room.bits(|s| s.tx.is_none());
    if let Some(tx) = room.seats[slot].as_ref().and_then(|s| s.tx.as_ref()) {
        let _ = tx.try_send(vec![0x81, slot as u8, here, asleep, u8::from(room.locked)]);
    }
    Ok(slot)
}

/// What the player's frame does. Returns false when the connection should end.
fn handle(app: &App, id: [u8; 16], slot: usize, frame: &[u8]) -> bool {
    let mut rooms = app.rooms.rooms();
    let Some(room) = rooms.get_mut(&id) else { return false };
    match frame.first() {
        Some(0x02) if frame.len() > 1 && frame.len() <= MAX_FRAME + 1 => {
            let mut out = Vec::with_capacity(frame.len() + 1);
            out.push(0x82);
            out.push(slot as u8);
            out.extend_from_slice(&frame[1..]);
            room.tell(&out, Some(slot));
            true
        }
        Some(0x03) if frame.len() == 34 && room.host_ok(&frame[1..33]) => {
            let gone = frame[33] as usize;
            if gone < PLAYERS && gone != slot {
                if let Some(seat) = room.seats[gone].take() {
                    if let Some(tx) = seat.tx {
                        let _ = tx.try_send(vec![0x85, close::REMOVED]);
                    }
                    room.tell(&[0x84, gone as u8], None);
                }
            }
            true
        }
        Some(0x04) | Some(0x05) if frame.len() == 33 && room.host_ok(&frame[1..33]) => {
            room.locked = frame[0] == 0x04;
            true
        }
        _ => false, // anything else is not a frame this server knows
    }
}

/// The player's connection went away: the seat sleeps for two minutes, unless a newer connection took it.
fn leave(app: &App, id: [u8; 16], slot: usize, conn: u64) {
    let mut rooms = app.rooms.rooms();
    let Some(room) = rooms.get_mut(&id) else { return };
    let Some(seat) = room.seats[slot].as_mut().filter(|s| s.conn == conn) else { return };
    seat.tx = None;
    seat.asleep_since = Some(Instant::now());
    room.tell(&[0x86, slot as u8], None);
    if room.seats.iter().all(|s| s.as_ref().is_none_or(|s| s.tx.is_none())) {
        room.empty_since = Some(Instant::now());
    }
}

async fn play(app: Shared, ip: IpAddr, id: [u8; 16], mut socket: WebSocket) {
    let Some(_ticket) = app.rooms.ticket(ip) else {
        return shut(&mut socket, close::BUSY).await;
    };
    let first = match tokio::time::timeout(HELLO, socket.recv()).await {
        Ok(Some(Ok(Message::Binary(b)))) => b,
        _ => return shut(&mut socket, close::REFUSED).await,
    };
    let Some(join) = read_join(&first) else {
        return shut(&mut socket, close::REFUSED).await;
    };
    let conn = {
        let mut n = app.rooms.next_conn.lock().unwrap_or_else(|e| e.into_inner());
        *n += 1;
        *n
    };
    let (tx, mut rx) = mpsc::channel::<Vec<u8>>(64);
    let slot = match seat(&app, ip, id, &join, tx, conn) {
        Ok(s) => s,
        Err(reason) => return shut(&mut socket, reason).await,
    };
    let mut ping = tokio::time::interval(PING);
    ping.tick().await;
    let (mut window, mut sent) = (Instant::now(), 0u32);
    loop {
        tokio::select! {
            out = rx.recv() => match out {
                Some(frame) => {
                    let end = frame.first() == Some(&0x85);
                    if socket.send(Message::Binary(frame.into())).await.is_err() || end { break; }
                }
                None => break,
            },
            got = socket.recv() => match got {
                Some(Ok(Message::Binary(frame))) => {
                    if window.elapsed() >= Duration::from_secs(1) { window = Instant::now(); sent = 0; }
                    sent += 1;
                    if sent > RATE { shut(&mut socket, close::TOO_FAST).await; break; }
                    if !handle(&app, id, slot, &frame) { break; }
                }
                Some(Ok(Message::Ping(_) | Message::Pong(_))) => {}
                _ => break,
            },
            _ = ping.tick() => { if socket.send(Message::Ping(Vec::new().into())).await.is_err() { break; } }
        }
    }
    leave(&app, id, slot, conn);
}

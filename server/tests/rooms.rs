//! The room relay with real WebSocket connections (docs/server-plan.md, section 5.2).
use dragon_server::{db, guard::solve, invite_hash, router, rooms::close, util::{b64, random, sha256}, App, Config, Shared};
use futures_util::{SinkExt, StreamExt};
use std::{net::SocketAddr, time::Duration};
use tokio::net::TcpStream;
use tokio_tungstenite::{
    connect_async,
    tungstenite::{client::IntoClientRequest, Message},
    MaybeTlsStream, WebSocketStream,
};

type Ws = WebSocketStream<MaybeTlsStream<TcpStream>>;

async fn server() -> (Shared, SocketAddr) {
    let app = App::new(db::open_memory().unwrap(), Config { pow_bits: 4, ..Config::default() });
    let listener = tokio::net::TcpListener::bind("127.0.0.1:0").await.unwrap();
    let addr = listener.local_addr().unwrap();
    let r = router(app.clone());
    tokio::spawn(async move { axum::serve(listener, r.into_make_service_with_connect_info::<SocketAddr>()).await.unwrap() });
    (app, addr)
}

async fn open(addr: SocketAddr, room: &[u8; 16], ip: &str, origin: &str) -> Result<Ws, String> {
    let mut req = format!("ws://{addr}/v1/room/{}", b64(room)).into_client_request().unwrap();
    req.headers_mut().insert("origin", origin.parse().unwrap());
    req.headers_mut().insert("cf-connecting-ip", ip.parse().unwrap());
    connect_async(req).await.map(|(ws, _)| ws).map_err(|e| e.to_string())
}

async fn next(ws: &mut Ws) -> Vec<u8> {
    loop {
        match tokio::time::timeout(Duration::from_secs(3), ws.next()).await.expect("a frame in time") {
            Some(Ok(Message::Binary(b))) => return b.to_vec(),
            Some(Ok(Message::Ping(_) | Message::Pong(_))) => continue,
            other => panic!("expected a frame, got {other:?}"),
        }
    }
}

async fn send(ws: &mut Ws, frame: Vec<u8>) {
    ws.send(Message::Binary(frame.into())).await.unwrap();
}

/// A device pass and a proof of work, as the host's game has them.
async fn host_papers(app: &Shared) -> ([u8; 32], String) {
    let key = format!("INV-{}", dragon_server::util::crockford(12));
    db::new_invite(&mut app.db.lock().unwrap(), &invite_hash(&key).unwrap(), 4).unwrap();
    let pass: [u8; 32] = random();
    assert!(db::redeem(&mut app.db.lock().unwrap(), &invite_hash(&key).unwrap(), &pass).unwrap());
    (pass, solve(&app.work.challenge(), 4))
}

fn create(seat: &[u8; 32], host_token: &[u8; 32], pass: &[u8; 32], work: &str) -> Vec<u8> {
    let mut f = vec![0x01];
    f.extend_from_slice(seat);
    f.extend_from_slice(&sha256(host_token));
    f.extend_from_slice(pass);
    f.extend_from_slice(work.as_bytes());
    f
}

fn join(seat: &[u8; 32]) -> Vec<u8> {
    let mut f = vec![0x01];
    f.extend_from_slice(seat);
    f
}

const ORIGIN: &str = "https://rajeevan.github.io";

#[tokio::test]
async fn friends_play_together_through_the_relay() {
    let (app, addr) = server().await;
    let room: [u8; 16] = random();
    let (host_token, host_seat): ([u8; 32], [u8; 32]) = (random(), random());

    let mut nobody = open(addr, &room, "10.0.0.9", ORIGIN).await.unwrap();
    send(&mut nobody, join(&random())).await;
    assert_eq!(next(&mut nobody).await, vec![0x85, close::NO_ROOM], "a room that doesn't exist can't be joined");

    let mut host = open(addr, &room, "10.0.0.1", ORIGIN).await.unwrap();
    let mut bad = create(&host_seat, &host_token, &random(), &solve(&app.work.challenge(), 4));
    send(&mut host, std::mem::take(&mut bad)).await;
    assert_eq!(next(&mut host).await, vec![0x85, close::REFUSED], "making a room needs a valid pass");

    let (pass, work) = host_papers(&app).await;
    let mut host = open(addr, &room, "10.0.0.1", ORIGIN).await.unwrap();
    send(&mut host, create(&host_seat, &host_token, &pass, &work)).await;
    assert_eq!(next(&mut host).await, vec![0x81, 0, 0b0001, 0, 0], "the host gets slot 0");

    let mut friends = vec![];
    for i in 1..4u8 {
        let mut f = open(addr, &room, &format!("10.0.1.{i}"), ORIGIN).await.unwrap();
        send(&mut f, join(&random())).await;
        let welcome = next(&mut f).await;
        assert_eq!(welcome[..2], [0x81, i]);
        assert_eq!(next(&mut host).await, vec![0x83, i], "the host hears who joined");
        friends.push(f);
    }
    let mut fifth = open(addr, &room, "10.0.2.1", ORIGIN).await.unwrap();
    send(&mut fifth, join(&random())).await;
    assert_eq!(next(&mut fifth).await, vec![0x85, close::FULL], "at most 4 players");

    send(&mut host, vec![0x02, 9, 9, 9]).await;
    for f in friends.iter_mut() {
        loop {
            let got = next(f).await;
            if got[0] == 0x82 {
                assert_eq!(got, vec![0x82, 0, 9, 9, 9], "everyone else gets the locked message, with the sender's slot");
                break;
            }
        }
    }

    // The host removes slot 2 and locks the room.
    let mut kick = vec![0x03];
    kick.extend_from_slice(&host_token);
    kick.push(2);
    send(&mut host, kick).await;
    assert_eq!(next(&mut friends[1]).await, vec![0x85, close::REMOVED]);
    let mut wrong = vec![0x04];
    wrong.extend_from_slice(&random::<32>());
    send(&mut friends[0], wrong).await; // not the host: this ends that connection, and locks nothing
    let mut lock = vec![0x04];
    lock.extend_from_slice(&host_token);
    send(&mut host, lock).await;
    tokio::time::sleep(Duration::from_millis(100)).await;
    let mut late = open(addr, &room, "10.0.3.1", ORIGIN).await.unwrap();
    send(&mut late, join(&random())).await;
    assert_eq!(next(&mut late).await, vec![0x85, close::LOCKED], "a locked room takes nobody new");
}

#[tokio::test]
async fn a_dropped_player_comes_back_to_the_same_seat() {
    let (app, addr) = server().await;
    let room: [u8; 16] = random();
    let (pass, work) = host_papers(&app).await;
    let mut host = open(addr, &room, "10.1.0.1", ORIGIN).await.unwrap();
    send(&mut host, create(&random(), &random(), &pass, &work)).await;
    next(&mut host).await;

    let kid: [u8; 32] = random();
    let mut phone = open(addr, &room, "10.1.0.2", ORIGIN).await.unwrap();
    send(&mut phone, join(&kid)).await;
    assert_eq!(next(&mut phone).await[..2], [0x81, 1]);
    assert_eq!(next(&mut host).await, vec![0x83, 1]);
    drop(phone);
    assert_eq!(next(&mut host).await, vec![0x86, 1], "the dragon falls asleep");

    let mut back = open(addr, &room, "10.1.0.2", ORIGIN).await.unwrap();
    send(&mut back, join(&kid)).await;
    assert_eq!(next(&mut back).await, vec![0x81, 1, 0b0011, 0, 0], "same slot, and nobody asleep");
    assert_eq!(next(&mut host).await, vec![0x87, 1], "and wakes up");
}

#[tokio::test]
async fn limits_on_rooms() {
    let (app, addr) = server().await;
    assert!(open(addr, &random(), "10.2.0.1", "https://evil.example").await.is_err(), "other websites can't connect");

    let room: [u8; 16] = random();
    let (pass, work) = host_papers(&app).await;
    let mut host = open(addr, &room, "10.2.0.1", ORIGIN).await.unwrap();
    send(&mut host, create(&random(), &random(), &pass, &work)).await;
    next(&mut host).await;
    let mut again = open(addr, &random(), "10.2.0.2", ORIGIN).await.unwrap();
    send(&mut again, create(&random(), &random(), &pass, &work)).await;
    assert_eq!(next(&mut again).await, vec![0x85, close::REFUSED], "a proof of work makes one room only");

    let mut big = vec![0x02];
    big.extend(vec![1u8; 4096]);
    let _ = host.send(Message::Binary(big.into())).await;
    let ended = tokio::time::timeout(Duration::from_secs(3), async {
        loop {
            match host.next().await {
                Some(Ok(Message::Binary(b))) if b[0] == 0x85 => return true,
                Some(Ok(Message::Close(_))) | None | Some(Err(_)) => return true,
                _ => {}
            }
        }
    })
    .await
    .unwrap_or(false);
    assert!(ended, "frames over 2 KB end the connection");

    let mut fast = open(addr, &room, "10.2.0.3", ORIGIN).await.unwrap();
    send(&mut fast, join(&random())).await;
    next(&mut fast).await;
    for _ in 0..30 {
        let _ = fast.send(Message::Binary(vec![0x02, 1].into())).await;
    }
    let mut closed = None;
    while let Ok(Some(Ok(m))) = tokio::time::timeout(Duration::from_secs(2), fast.next()).await {
        if let Message::Binary(b) = m {
            if b[0] == 0x85 {
                closed = Some(b[1]);
                break;
            }
        }
    }
    assert_eq!(closed, Some(close::TOO_FAST), "at most 20 frames a second");

    let ip = "10.2.9.9";
    let mut held = vec![];
    for _ in 0..4 {
        held.push(open(addr, &random(), ip, ORIGIN).await.unwrap());
    }
    let mut fifth = open(addr, &random(), ip, ORIGIN).await.unwrap();
    assert_eq!(next(&mut fifth).await, vec![0x85, close::BUSY], "at most 4 connections per address");
}

//! The tests the plan asks for before the server goes online (section 8), for the sync part.
use axum::{body::Body, http::Request, http::StatusCode, Router};
use dragon_server::{backup, db, guard::solve, invite_hash, router, util::{b64, random, sha256}, App, Config, Shared};
use http_body_util::BodyExt;
use serde_json::Value;
use tower::ServiceExt;

const ORIGIN: &str = "https://rajeevan.github.io";

struct T {
    app: Shared,
    router: Router,
    ip: String,
}

struct Reply {
    status: StatusCode,
    rev: Option<i64>,
    body: Vec<u8>,
}

impl Reply {
    fn json(&self) -> Value {
        serde_json::from_slice(&self.body).unwrap_or(Value::Null)
    }
}

impl T {
    fn new() -> T {
        let app = App::new(db::open_memory().unwrap(), Config { pow_bits: 4, ..Config::default() });
        T { router: router(app.clone()), app, ip: "192.0.2.1".into() }
    }

    async fn call(&self, method: &str, path: &str, headers: &[(&str, String)], body: Vec<u8>) -> Reply {
        let mut req = Request::builder().method(method).uri(path).header("origin", ORIGIN).header("cf-connecting-ip", &self.ip);
        for (k, v) in headers {
            req = req.header(*k, v);
        }
        let res = self.router.clone().oneshot(req.body(Body::from(body)).unwrap()).await.unwrap();
        let status = res.status();
        let rev = res.headers().get("x-di-rev").and_then(|v| v.to_str().ok()).and_then(|v| v.parse().ok());
        let body = res.into_body().collect().await.unwrap().to_bytes().to_vec();
        Reply { status, rev, body }
    }

    async fn work(&self) -> String {
        let r = self.call("GET", "/v1/work", &[], vec![]).await;
        let j = r.json();
        solve(j["challenge"].as_str().unwrap(), j["bits"].as_u64().unwrap() as u32)
    }

    /// Makes an invite key the way `dragon-server invite new` does. Returns (key, family).
    fn invite(&self, uses: i64) -> (String, i64) {
        let key = format!("INV-{}", dragon_server::util::group(&dragon_server::util::crockford(12)));
        let family = db::new_invite(&mut self.app.db.lock().unwrap(), &invite_hash(&key).unwrap(), uses).unwrap();
        (key, family)
    }

    async fn redeem(&self, key: &str) -> Reply {
        let body = serde_json::json!({ "invite": key, "work": self.work().await }).to_string();
        self.call("POST", "/v1/invite/redeem", &[("content-type", "application/json".into())], body.into_bytes()).await
    }

    async fn pass(&self) -> String {
        let (key, _) = self.invite(4);
        self.redeem(&key).await.json()["pass"].as_str().unwrap().to_string()
    }
}

/// What one family's device knows: the record id, the auth key and its device token.
#[derive(Clone)]
struct Device {
    rid: String,
    auth: [u8; 32],
    token: [u8; 32],
}

impl Device {
    fn new() -> Device {
        Device { rid: b64(&random::<16>()), auth: random(), token: random() }
    }
    fn other(&self) -> Device {
        Device { token: random(), ..self.clone() }
    }
    fn headers(&self) -> Vec<(&'static str, String)> {
        vec![("authorization", format!("DI {}", b64(&self.auth))), ("x-di-device", b64(&self.token))]
    }
    fn path(&self) -> String {
        format!("/v1/sync/{}", self.rid)
    }
}

fn blob(fill: u8) -> Vec<u8> {
    vec![fill; 100]
}

async fn create(t: &T, d: &Device) -> Reply {
    let mut h = d.headers();
    h.push(("x-di-pass", t.pass().await));
    h.push(("x-di-work", t.work().await));
    t.call("PUT", &d.path(), &h, blob(1)).await
}

#[tokio::test]
async fn make_load_and_save() {
    let t = T::new();
    let d = Device::new();
    let r = create(&t, &d).await;
    assert_eq!(r.status, StatusCode::CREATED);
    assert_eq!(r.rev, Some(1));
    assert_eq!(create(&t, &d).await.status, StatusCode::CONFLICT, "a record is made only once");

    let r = t.call("GET", &d.path(), &d.headers(), vec![]).await;
    assert_eq!((r.status, r.rev, r.body), (StatusCode::OK, Some(1), blob(1)));

    let mut h = d.headers();
    h.push(("if-match", "1".into()));
    let r = t.call("PUT", &d.path(), &h, blob(2)).await;
    assert_eq!((r.status, r.rev), (StatusCode::OK, Some(2)));

    let r = t.call("PUT", &d.path(), &h, blob(3)).await;
    assert_eq!((r.status, r.rev), (StatusCode::PRECONDITION_FAILED, Some(2)), "saving on an old revision is refused");
    assert_eq!(t.call("GET", &d.path(), &d.headers(), vec![]).await.body, blob(2));

    assert_eq!(t.call("DELETE", &d.path(), &d.headers(), vec![]).await.status, StatusCode::NO_CONTENT);
    assert_eq!(t.call("GET", &d.path(), &d.headers(), vec![]).await.status, StatusCode::NOT_FOUND);
}

#[tokio::test]
async fn making_a_record_needs_a_pass_and_work() {
    let t = T::new();
    let d = Device::new();
    let mut h = d.headers();
    h.push(("x-di-work", t.work().await));
    assert_eq!(t.call("PUT", &d.path(), &h, blob(1)).await.status, StatusCode::FORBIDDEN, "no pass");

    let pass = t.pass().await;
    let mut h = d.headers();
    h.push(("x-di-pass", pass.clone()));
    h.push(("x-di-work", "nonsense.1".into()));
    assert_eq!(t.call("PUT", &d.path(), &h, blob(1)).await.status, StatusCode::FORBIDDEN, "no proof of work");

    let work = t.work().await;
    let mut h = d.headers();
    h.push(("x-di-pass", pass.clone()));
    h.push(("x-di-work", work.clone()));
    assert_eq!(t.call("PUT", &d.path(), &h, blob(1)).await.status, StatusCode::CREATED);
    let other = Device::new();
    let mut h = other.headers();
    h.push(("x-di-pass", pass));
    h.push(("x-di-work", work));
    assert_eq!(t.call("PUT", &other.path(), &h, blob(1)).await.status, StatusCode::FORBIDDEN, "a proof of work is used once");
}

#[tokio::test]
async fn wrong_pins_lock_but_known_devices_keep_syncing() {
    let t = T::new();
    let d = Device::new();
    create(&t, &d).await;
    let mut thief = Device { auth: random(), token: random(), ..d.clone() };
    for i in 0..5 {
        let r = t.call("POST", &format!("{}/devices", d.path()), &thief.headers(), vec![]).await;
        assert_eq!(r.status, StatusCode::UNAUTHORIZED, "try {i}");
    }
    let r = t.call("POST", &format!("{}/devices", d.path()), &thief.headers(), vec![]).await;
    assert_eq!(r.status, StatusCode::TOO_MANY_REQUESTS, "locked after 5 wrong PINs");
    assert!(r.json()["retryAfter"].as_i64().unwrap() > 0);

    thief.auth = d.auth;
    let r = t.call("POST", &format!("{}/devices", d.path()), &thief.headers(), vec![]).await;
    assert_eq!(r.status, StatusCode::TOO_MANY_REQUESTS, "even the right PIN waits on a new device while locked");

    let r = t.call("GET", &d.path(), &d.headers(), vec![]).await;
    assert_eq!(r.status, StatusCode::OK, "a known device still syncs during the lock");
}

#[tokio::test]
async fn devices_are_added_listed_and_removed() {
    let t = T::new();
    let d = Device::new();
    create(&t, &d).await;
    let second = d.other();
    assert_eq!(t.call("GET", &d.path(), &second.headers(), vec![]).await.status, StatusCode::FORBIDDEN, "unknown device");
    let r = t.call("POST", &format!("{}/devices", d.path()), &second.headers(), vec![]).await;
    assert_eq!((r.status, r.json()["n"].as_i64()), (StatusCode::CREATED, Some(2)));
    assert_eq!(t.call("GET", &d.path(), &second.headers(), vec![]).await.status, StatusCode::OK);

    let list = t.call("GET", &format!("{}/devices", d.path()), &d.headers(), vec![]).await.json();
    assert_eq!(list.as_array().unwrap().len(), 2);
    assert_eq!(t.call("DELETE", &format!("{}/devices/2", d.path()), &d.headers(), vec![]).await.status, StatusCode::NO_CONTENT);
    assert_eq!(t.call("GET", &d.path(), &second.headers(), vec![]).await.status, StatusCode::FORBIDDEN, "removed");

    for _ in 2..=8 {
        assert_eq!(t.call("POST", &format!("{}/devices", d.path()), &d.other().headers(), vec![]).await.status, StatusCode::CREATED);
    }
    assert_eq!(t.call("POST", &format!("{}/devices", d.path()), &d.other().headers(), vec![]).await.status, StatusCode::CONFLICT, "at most 8");
}

#[tokio::test]
async fn a_pin_change_shuts_out_old_devices_without_locking() {
    let t = T::new();
    let d = Device::new();
    create(&t, &d).await;
    let old = d.other();
    t.call("POST", &format!("{}/devices", d.path()), &old.headers(), vec![]).await;

    let new_auth: [u8; 32] = random();
    let mut h = d.headers();
    h.push(("if-match", "1".into()));
    h.push(("x-di-new-auth", b64(&sha256(&new_auth))));
    let r = t.call("POST", &format!("{}/rekey", d.path()), &h, blob(5)).await;
    assert_eq!((r.status, r.rev), (StatusCode::OK, Some(2)));

    for _ in 0..10 {
        let r = t.call("GET", &d.path(), &old.headers(), vec![]).await;
        assert_eq!((r.status, r.json()["reason"].as_str()), (StatusCode::UNAUTHORIZED, Some("rekeyed")));
    }
    let fresh = Device { auth: new_auth, ..old.clone() };
    let r = t.call("POST", &format!("{}/devices", d.path()), &fresh.headers(), vec![]).await;
    assert_eq!(r.status, StatusCode::CREATED, "old keys did not lock the record");
    assert_eq!(t.call("GET", &d.path(), &fresh.headers(), vec![]).await.body, blob(5));
    let changer = Device { auth: new_auth, ..d.clone() };
    assert_eq!(t.call("GET", &d.path(), &changer.headers(), vec![]).await.status, StatusCode::OK, "the device that changed it stays");
}

#[tokio::test]
async fn invite_keys_are_for_one_family_four_devices_one_month() {
    let t = T::new();
    let (key, family) = t.invite(4);
    let mut passes = vec![];
    for _ in 0..4 {
        let r = t.redeem(&key.to_lowercase().replace('-', " ")).await;
        assert_eq!(r.status, StatusCode::OK, "keys read the way people type them");
        passes.push(r.json()["pass"].as_str().unwrap().to_string());
    }
    assert_eq!(t.redeem(&key).await.status, StatusCode::FORBIDDEN, "a fifth device is refused");
    assert_ne!(passes[0], passes[1], "each device gets its own pass");
    assert_eq!(t.redeem("INV-0000-0000-0000").await.status, StatusCode::FORBIDDEN);

    let (old, _) = t.invite(1);
    t.app.db.lock().unwrap().execute("UPDATE invites SET expires_day = expires_day - 40", []).unwrap();
    assert_eq!(t.redeem(&old).await.status, StatusCode::FORBIDDEN, "older than a month");

    let (k, f) = t.invite(2);
    db::revoke_family(&t.app.db.lock().unwrap(), f).unwrap();
    assert_eq!(t.redeem(&k).await.status, StatusCode::FORBIDDEN, "revoked family");

    db::revoke_family(&t.app.db.lock().unwrap(), family).unwrap();
    let d = Device::new();
    let mut h = d.headers();
    h.push(("x-di-pass", passes[3].clone()));
    h.push(("x-di-work", t.work().await));
    assert_eq!(t.call("PUT", &d.path(), &h, blob(1)).await.status, StatusCode::FORBIDDEN, "a revoked family's passes stop working");
}

#[tokio::test]
async fn origin_sizes_and_limits() {
    let t = T::new();
    let req = Request::builder().uri("/v1/work").header("origin", "https://evil.example").body(Body::empty()).unwrap();
    assert_eq!(t.router.clone().oneshot(req).await.unwrap().status(), StatusCode::FORBIDDEN, "other websites are refused");
    let req = Request::builder().uri("/v1/work").body(Body::empty()).unwrap();
    assert_eq!(t.router.clone().oneshot(req).await.unwrap().status(), StatusCode::FORBIDDEN, "no Origin is refused");
    let req = Request::builder().uri("/v1/health").body(Body::empty()).unwrap();
    assert_eq!(t.router.clone().oneshot(req).await.unwrap().status(), StatusCode::OK, "the health check is open");

    let d = Device::new();
    create(&t, &d).await;
    let mut h = d.headers();
    h.push(("if-match", "1".into()));
    let r = t.call("PUT", &d.path(), &h, vec![0; 256 * 1024 + 1]).await;
    assert_eq!(r.status, StatusCode::PAYLOAD_TOO_LARGE, "blobs over 256 KB are refused");
    assert_eq!(t.call("PUT", &d.path(), &h, vec![0; 10]).await.status, StatusCode::BAD_REQUEST, "too small to be a blob");

    let mut busy = T::new();
    busy.ip = "198.51.100.7".into();
    let mut statuses = vec![];
    for _ in 0..31 {
        statuses.push(busy.call("GET", &d.path(), &d.headers(), vec![]).await.status);
    }
    assert_eq!(statuses.last(), Some(&StatusCode::TOO_MANY_REQUESTS), "30 sync requests a minute per address");
}

#[test]
fn backups_are_written_and_old_ones_dropped() {
    let dir = tempfile::tempdir().unwrap();
    let conn = db::open(&dir.path().join("dragon.db")).unwrap();
    for name in ["dragon-2000-01-01.db", "dragon-2000-01-02.db", "dragon-2000-01-03.db"] {
        std::fs::write(dir.path().join("backups").join(name), b"").unwrap_or_else(|_| {
            std::fs::create_dir_all(dir.path().join("backups")).unwrap();
            std::fs::write(dir.path().join("backups").join(name), b"").unwrap();
        });
    }
    let path = backup(&conn, &dir.path().join("backups"), 2).unwrap();
    assert!(db::open(&path).is_ok());
    let left = std::fs::read_dir(dir.path().join("backups")).unwrap().count();
    assert_eq!(left, 2, "only the newest are kept");
}

#[tokio::test]
async fn the_address_itself_says_what_it_is() {
    let t = T::new();
    let req = Request::builder().uri("/").body(Body::empty()).unwrap();
    let res = t.router.clone().oneshot(req).await.unwrap();
    assert_eq!(res.status(), StatusCode::OK);
    let text = res.into_body().collect().await.unwrap().to_bytes();
    assert!(std::str::from_utf8(&text).unwrap().contains("admin port (usually 8788)"));
}

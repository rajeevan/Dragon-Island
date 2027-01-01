//! Dragon Island's small server. See docs/server-plan.md for the design.
//!
//! Step 1 of the plan: encrypted progress sync, devices, invite keys, and the limits around them.
//! Step 3: rooms for playing together (`rooms.rs`). The server never sees anything it can read: the game encrypts on the device.
pub mod admin;
pub mod db;
pub mod guard;
pub mod rooms;
pub mod util;

use axum::{
    body::Bytes,
    extract::{ConnectInfo, DefaultBodyLimit, FromRequestParts, Path, Request, State},
    http::{header, request::Parts, HeaderMap, HeaderName, HeaderValue, Method, StatusCode},
    middleware::{self, Next},
    response::{IntoResponse, Response},
    routing::{delete, get, post},
    Json, Router,
};
use guard::{Counters, Limit, Limits, Work};
use rusqlite::Connection;
use serde::Deserialize;
use serde_json::json;
use std::{
    convert::Infallible,
    net::{IpAddr, Ipv4Addr, SocketAddr},
    path::{Path as FsPath, PathBuf},
    sync::{Arc, Mutex},
    time::Duration,
};
use subtle::ConstantTimeEq;
use tower_http::{
    cors::{AllowOrigin, CorsLayer},
    timeout::TimeoutLayer,
};
use util::{b64, now, sha256, today, unb64};

/// The largest encrypted progress the server takes.
pub const MAX_BLOB: usize = 256 * 1024;
/// The smallest: version byte, nonce and GCM tag.
const MIN_BLOB: usize = 1 + 12 + 16;

/// Where the public game is: its own domain, and GitHub's address, which sends browsers there.
pub const DEFAULT_ORIGINS: [&str; 2] = ["https://code.rajeevan.dev", "https://rajeevan.github.io"];

/// An allowed address as a browser sends it in `Origin`: scheme and host (and port) only, lower case, no `/` or path.
/// So `https://Code.Rajeevan.dev/` and `https://code.rajeevan.dev/Dragon-Island/` both mean `https://code.rajeevan.dev`.
pub fn origin(text: &str) -> Option<String> {
    let t = text.trim().to_ascii_lowercase();
    let (scheme, rest) = t.split_once("://")?;
    let host = rest.split(['/', '?', '#']).next()?;
    (matches!(scheme, "http" | "https") && !host.is_empty() && !host.contains('@')).then(|| format!("{scheme}://{host}"))
}

pub struct Config {
    /// Web addresses allowed to use the server, such as `https://code.rajeevan.dev`. Written as a browser sends them: see `origin`.
    pub origins: Vec<String>,
    /// Zero bits the proof of work needs.
    pub pow_bits: u32,
    /// Take the visitor's address from Cloudflare's `CF-Connecting-IP` header. Only safe when
    /// nothing but the tunnel can reach the server, as in the Docker setup.
    pub trust_cf: bool,
    /// No new records once the database is this big.
    pub max_db_bytes: i64,
}

impl Default for Config {
    fn default() -> Self {
        Config { origins: DEFAULT_ORIGINS.iter().map(|o| o.to_string()).collect(), pow_bits: 18, trust_cf: true, max_db_bytes: 1 << 30 }
    }
}

pub struct App {
    pub db: Mutex<Connection>,
    pub cfg: Config,
    pub limits: Limits,
    pub work: Work,
    pub counters: Counters,
    pub rooms: rooms::Rooms,
}

pub type Shared = Arc<App>;

impl App {
    pub fn new(db: Connection, cfg: Config) -> Shared {
        let work = Work::new(cfg.pow_bits);
        Arc::new(App { db: Mutex::new(db), cfg, limits: Limits::default(), work, counters: Counters::default(), rooms: rooms::Rooms::default() })
    }

    pub(crate) fn db(&self) -> std::sync::MutexGuard<'_, Connection> {
        self.db.lock().unwrap_or_else(|e| e.into_inner())
    }

    fn limit(&self, ip: IpAddr, kind: Limit) -> Result<(), Fail> {
        if self.limits.allow(ip, kind) {
            Ok(())
        } else {
            Counters::add(&self.counters.refused_limit);
            Err(Fail::Limit)
        }
    }
}

/// Every way a request can be refused. The answers say as little as they can.
#[derive(Debug)]
pub enum Fail {
    BadRequest(&'static str),
    WrongPin,
    Rekeyed,
    UnknownDevice,
    Forbidden(&'static str),
    NotFound,
    Exists,
    Stale(i64),
    TooMany(&'static str),
    Locked(i64),
    Limit,
    Full,
    Server,
}

impl From<rusqlite::Error> for Fail {
    fn from(e: rusqlite::Error) -> Self {
        tracing::error!("database: {e}");
        Fail::Server
    }
}

impl IntoResponse for Fail {
    fn into_response(self) -> Response {
        let (status, body) = match self {
            Fail::BadRequest(why) => (StatusCode::BAD_REQUEST, json!({ "error": why })),
            Fail::WrongPin => (StatusCode::UNAUTHORIZED, json!({ "error": "wrong", "reason": "wrong" })),
            Fail::Rekeyed => (StatusCode::UNAUTHORIZED, json!({ "error": "the PIN was changed", "reason": "rekeyed" })),
            Fail::UnknownDevice => (StatusCode::FORBIDDEN, json!({ "error": "unknown device", "reason": "device" })),
            Fail::Forbidden(why) => (StatusCode::FORBIDDEN, json!({ "error": why })),
            Fail::NotFound => (StatusCode::NOT_FOUND, json!({ "error": "none" })),
            Fail::Exists => (StatusCode::CONFLICT, json!({ "error": "exists" })),
            Fail::Stale(rev) => {
                let mut r = (StatusCode::PRECONDITION_FAILED, Json(json!({ "error": "newer copy", "rev": rev }))).into_response();
                r.headers_mut().insert(REV, HeaderValue::from(rev));
                return r;
            }
            Fail::TooMany(why) => (StatusCode::CONFLICT, json!({ "error": why })),
            Fail::Locked(wait) => {
                let mut r = (StatusCode::TOO_MANY_REQUESTS, Json(json!({ "error": "locked", "retryAfter": wait }))).into_response();
                r.headers_mut().insert(header::RETRY_AFTER, HeaderValue::from(wait));
                return r;
            }
            Fail::Limit => (StatusCode::TOO_MANY_REQUESTS, json!({ "error": "slow down" })),
            Fail::Full => (StatusCode::INSUFFICIENT_STORAGE, json!({ "error": "full" })),
            Fail::Server => (StatusCode::INTERNAL_SERVER_ERROR, json!({ "error": "server" })),
        };
        (status, Json(body)).into_response()
    }
}

const REV: HeaderName = HeaderName::from_static("x-di-rev");
const DEVICE: HeaderName = HeaderName::from_static("x-di-device");
const PASS: HeaderName = HeaderName::from_static("x-di-pass");
const WORK: HeaderName = HeaderName::from_static("x-di-work");
const NEW_AUTH: HeaderName = HeaderName::from_static("x-di-new-auth");

/// The visitor's address, used only for the limits in memory.
pub struct ClientIp(pub IpAddr);

impl FromRequestParts<Shared> for ClientIp {
    type Rejection = Infallible;

    async fn from_request_parts(parts: &mut Parts, app: &Shared) -> Result<Self, Infallible> {
        if app.cfg.trust_cf {
            if let Some(ip) = parts.headers.get("cf-connecting-ip").and_then(|v| v.to_str().ok()).and_then(|v| v.trim().parse().ok()) {
                return Ok(ClientIp(ip));
            }
        }
        let peer = parts.extensions.get::<ConnectInfo<SocketAddr>>().map(|c| c.0.ip());
        Ok(ClientIp(peer.unwrap_or(IpAddr::V4(Ipv4Addr::UNSPECIFIED))))
    }
}

fn key32(headers: &HeaderMap, name: &HeaderName) -> Option<[u8; 32]> {
    let text = headers.get(name)?.to_str().ok()?;
    unb64(text, 32)?.try_into().ok()
}

fn auth_key(headers: &HeaderMap) -> Result<[u8; 32], Fail> {
    let text = headers.get(header::AUTHORIZATION).and_then(|v| v.to_str().ok()).ok_or(Fail::BadRequest("Authorization missing"))?;
    let key = text.strip_prefix("DI ").ok_or(Fail::BadRequest("Authorization must be DI <key>"))?;
    unb64(key, 32).and_then(|k| k.try_into().ok()).ok_or(Fail::BadRequest("bad key"))
}

fn base_rev(headers: &HeaderMap) -> Result<Option<i64>, Fail> {
    match headers.get(header::IF_MATCH) {
        None => Ok(None),
        Some(v) => v.to_str().ok().map(|s| s.trim().trim_matches('"')).and_then(|s| s.parse().ok()).map(Some).ok_or(Fail::BadRequest("bad If-Match")),
    }
}

fn record_id(text: &str) -> Result<Vec<u8>, Fail> {
    unb64(text, 16).ok_or(Fail::NotFound)
}

fn check_blob(body: &[u8]) -> Result<(), Fail> {
    if body.len() < MIN_BLOB || body.len() > MAX_BLOB {
        return Err(Fail::BadRequest("bad size"));
    }
    Ok(())
}

/// Opens a record for a request: the right auth key, and a known device unless `new_device`.
/// Wrong keys count toward the lock. The lock only stops requests from unknown devices.
fn access(app: &App, conn: &Connection, rid: &[u8], headers: &HeaderMap, new_device: bool) -> Result<db::Record, Fail> {
    let rec = db::record(conn, rid)?.ok_or(Fail::NotFound)?;
    let auth = auth_key(headers)?;
    let device = key32(headers, &DEVICE);
    let known = match &device {
        Some(d) => db::device_known(conn, rid, d)?,
        None => false,
    };
    let t = now();
    if rec.locked_until > t && !known {
        Counters::add(&app.counters.locked);
        return Err(Fail::Locked(rec.locked_until - t));
    }
    let hash = sha256(&auth);
    if bool::from(hash.ct_eq(&rec.auth)) {
        if !new_device && !known {
            return Err(Fail::UnknownDevice);
        }
        db::reset_fails(conn, rid)?;
        return Ok(rec);
    }
    if let (Some(prev), Some(until)) = (rec.prev_auth, rec.prev_until) {
        if until >= today() && bool::from(hash.ct_eq(&prev)) {
            return Err(Fail::Rekeyed);
        }
    }
    Counters::add(&app.counters.wrong_pin);
    db::fail(conn, rid, rec.fails, t)?;
    Err(Fail::WrongPin)
}

fn with_rev(status: StatusCode, rev: i64, body: impl IntoResponse) -> Response {
    let mut r = (status, body).into_response();
    r.headers_mut().insert(REV, HeaderValue::from(rev));
    r
}

async fn get_sync(State(app): State<Shared>, ClientIp(ip): ClientIp, Path(rid): Path<String>, headers: HeaderMap) -> Result<Response, Fail> {
    app.limit(ip, Limit::Sync)?;
    let rid = record_id(&rid)?;
    let conn = app.db();
    let rec = access(&app, &conn, &rid, &headers, false)?;
    let blob = db::blob(&conn, &rid)?;
    Ok(with_rev(StatusCode::OK, rec.rev, ([(header::CONTENT_TYPE, "application/octet-stream")], blob)))
}

async fn put_sync(State(app): State<Shared>, ClientIp(ip): ClientIp, Path(rid): Path<String>, headers: HeaderMap, body: Bytes) -> Result<Response, Fail> {
    app.limit(ip, Limit::Sync)?;
    let rid = record_id(&rid)?;
    check_blob(&body)?;
    match base_rev(&headers)? {
        Some(base) => {
            let conn = app.db();
            access(&app, &conn, &rid, &headers, false)?;
            match db::save(&conn, &rid, base, &body)? {
                Ok(rev) => Ok(with_rev(StatusCode::OK, rev, Json(json!({ "rev": rev })))),
                Err(current) => Err(Fail::Stale(current)),
            }
        }
        None => create(&app, ip, &rid, &headers, &body),
    }
}

/// A new record: needs a device pass, a proof of work, room in the database, and the create limit.
fn create(app: &App, ip: IpAddr, rid: &[u8], headers: &HeaderMap, blob: &[u8]) -> Result<Response, Fail> {
    let auth = auth_key(headers)?;
    let device = key32(headers, &DEVICE).ok_or(Fail::BadRequest("X-DI-Device missing"))?;
    let pass = key32(headers, &PASS).ok_or(Fail::Forbidden("pass needed"))?;
    let work = headers.get(&WORK).and_then(|v| v.to_str().ok()).unwrap_or("");
    app.limit(ip, Limit::Create)?;
    if !app.work.check(work) {
        Counters::add(&app.counters.refused_work);
        return Err(Fail::Forbidden("proof of work"));
    }
    let mut conn = app.db();
    let family = db::pass_family(&conn, &pass)?.ok_or(Fail::Forbidden("pass not valid"))?;
    if db::size(&conn)? >= app.cfg.max_db_bytes {
        return Err(Fail::Full);
    }
    if !db::create(&mut conn, rid, &sha256(&auth), blob, family, &device)? {
        return Err(Fail::Exists);
    }
    Counters::add(&app.counters.records_made);
    Ok(with_rev(StatusCode::CREATED, 1, Json(json!({ "rev": 1 }))))
}

async fn delete_sync(State(app): State<Shared>, ClientIp(ip): ClientIp, Path(rid): Path<String>, headers: HeaderMap) -> Result<StatusCode, Fail> {
    app.limit(ip, Limit::Sync)?;
    let rid = record_id(&rid)?;
    let conn = app.db();
    access(&app, &conn, &rid, &headers, false)?;
    db::delete(&conn, &rid)?;
    Ok(StatusCode::NO_CONTENT)
}

async fn rekey(State(app): State<Shared>, ClientIp(ip): ClientIp, Path(rid): Path<String>, headers: HeaderMap, body: Bytes) -> Result<Response, Fail> {
    app.limit(ip, Limit::Sync)?;
    let rid = record_id(&rid)?;
    check_blob(&body)?;
    let base = base_rev(&headers)?.ok_or(Fail::BadRequest("If-Match needed"))?;
    let new_auth = key32(&headers, &NEW_AUTH).ok_or(Fail::BadRequest("X-DI-New-Auth missing"))?;
    let mut conn = app.db();
    access(&app, &conn, &rid, &headers, false)?;
    let device = key32(&headers, &DEVICE).ok_or(Fail::UnknownDevice)?;
    match db::rekey(&mut conn, &rid, base, &new_auth, &body, &device)? {
        Ok(rev) => Ok(with_rev(StatusCode::OK, rev, Json(json!({ "rev": rev })))),
        Err(current) => Err(Fail::Stale(current)),
    }
}

async fn add_device(State(app): State<Shared>, ClientIp(ip): ClientIp, Path(rid): Path<String>, headers: HeaderMap) -> Result<Response, Fail> {
    app.limit(ip, Limit::Sync)?;
    let rid = record_id(&rid)?;
    let device = key32(&headers, &DEVICE).ok_or(Fail::BadRequest("X-DI-Device missing"))?;
    let conn = app.db();
    access(&app, &conn, &rid, &headers, true)?;
    match db::add_device(&conn, &rid, &device)? {
        Some(n) => Ok((StatusCode::CREATED, Json(json!({ "n": n }))).into_response()),
        None => Err(Fail::TooMany("too many devices")),
    }
}

async fn list_devices(State(app): State<Shared>, ClientIp(ip): ClientIp, Path(rid): Path<String>, headers: HeaderMap) -> Result<Response, Fail> {
    app.limit(ip, Limit::Sync)?;
    let rid = record_id(&rid)?;
    let conn = app.db();
    access(&app, &conn, &rid, &headers, false)?;
    let list: Vec<_> = db::devices(&conn, &rid)?.into_iter().map(|(n, day)| json!({ "n": n, "addedDay": day })).collect();
    Ok(Json(list).into_response())
}

async fn remove_device(State(app): State<Shared>, ClientIp(ip): ClientIp, Path((rid, n)): Path<(String, i64)>, headers: HeaderMap) -> Result<StatusCode, Fail> {
    app.limit(ip, Limit::Sync)?;
    let rid = record_id(&rid)?;
    let conn = app.db();
    access(&app, &conn, &rid, &headers, false)?;
    if db::remove_device(&conn, &rid, n)? {
        Ok(StatusCode::NO_CONTENT)
    } else {
        Err(Fail::NotFound)
    }
}

async fn work(State(app): State<Shared>, ClientIp(ip): ClientIp) -> Result<Response, Fail> {
    app.limit(ip, Limit::Sync)?;
    Ok(Json(json!({ "challenge": app.work.challenge(), "bits": app.work.bits })).into_response())
}

#[derive(Deserialize)]
struct Redeem {
    invite: String,
    work: String,
}

/// Reads an invite key as typed: `INV-7KQM-X2PA-9FDE`, any case, with or without dashes.
pub fn invite_hash(text: &str) -> Option<[u8; 32]> {
    let text = text.trim().to_ascii_uppercase();
    let text = text.strip_prefix("INV").unwrap_or(&text);
    let code = util::normalize_code(text)?;
    (code.len() == 12).then(|| sha256(format!("dragon-island/invite/v1/{code}").as_bytes()))
}

async fn redeem(State(app): State<Shared>, ClientIp(ip): ClientIp, Json(req): Json<Redeem>) -> Result<Response, Fail> {
    app.limit(ip, Limit::Invite)?;
    if !app.work.check(&req.work) {
        Counters::add(&app.counters.refused_work);
        return Err(Fail::Forbidden("proof of work"));
    }
    let refused = || {
        Counters::add(&app.counters.refused_invite);
        Fail::Forbidden("invite key not valid")
    };
    let hash = invite_hash(&req.invite).ok_or_else(refused)?;
    let pass: [u8; 32] = util::random();
    if !db::redeem(&mut app.db(), &hash, &pass)? {
        return Err(refused());
    }
    Counters::add(&app.counters.invites_redeemed);
    Ok(Json(json!({ "pass": b64(&pass) })).into_response())
}

/// What a browser sees at the server's address: not the admin page, which is only at home.
async fn home() -> &'static str {
    "Dragon Island's server is running. Only the game talks to it. The admin page is not here: it is only on the server's own network, on its admin port (usually 8788).\n"
}

async fn health() -> &'static str {
    "ok"
}

/// Only the game's own page may use the server from a browser. The health check is open, for Docker.
async fn origin_check(State(app): State<Shared>, req: Request, next: Next) -> Response {
    Counters::add(&app.counters.requests);
    if !matches!(req.uri().path(), "/v1/health" | "/") {
        let origin = req.headers().get(header::ORIGIN).and_then(|v| v.to_str().ok()).unwrap_or("");
        if !app.cfg.origins.iter().any(|o| o == origin) {
            Counters::add(&app.counters.refused_origin);
            return (StatusCode::FORBIDDEN, Json(json!({ "error": "origin" }))).into_response();
        }
    }
    let mut response = next.run(req).await;
    response.headers_mut().insert(header::CACHE_CONTROL, HeaderValue::from_static("no-store"));
    response
}

/// All routes, with CORS, the Origin check, size caps and timeouts.
pub fn router(app: Shared) -> Router {
    let origins: Vec<HeaderValue> = app.cfg.origins.iter().filter_map(|o| o.parse().ok()).collect();
    let cors = CorsLayer::new()
        .allow_origin(AllowOrigin::list(origins))
        .allow_methods([Method::GET, Method::PUT, Method::POST, Method::DELETE])
        .allow_headers([header::AUTHORIZATION, header::IF_MATCH, header::CONTENT_TYPE, DEVICE, PASS, WORK, NEW_AUTH])
        .expose_headers([REV, header::RETRY_AFTER])
        .max_age(Duration::from_secs(600));
    Router::new()
        .route("/v1/sync/{rid}", get(get_sync).put(put_sync).delete(delete_sync))
        .route("/v1/sync/{rid}/rekey", post(rekey))
        .route("/v1/sync/{rid}/devices", get(list_devices).post(add_device))
        .route("/v1/sync/{rid}/devices/{n}", delete(remove_device))
        .route("/v1/work", get(work))
        .route("/v1/invite/redeem", post(redeem))
        .route("/v1/room/{room}", get(rooms::upgrade))
        .route("/v1/health", get(health))
        .route("/", get(home))
        .layer(DefaultBodyLimit::max(MAX_BLOB))
        .layer(middleware::from_fn_with_state(app.clone(), origin_check))
        .layer(cors)
        .layer(TimeoutLayer::with_status_code(StatusCode::REQUEST_TIMEOUT, Duration::from_secs(10)))
        .with_state(app)
}

/// Copies the database with SQLite's online backup into `dir`, named by day, and keeps the newest `keep`.
pub fn backup(conn: &Connection, dir: &FsPath, keep: usize) -> rusqlite::Result<PathBuf> {
    std::fs::create_dir_all(dir).map_err(|e| rusqlite::Error::InvalidPath(PathBuf::from(e.to_string())))?;
    let path = dir.join(format!("dragon-{}.db", util::date(today())));
    let _ = std::fs::remove_file(&path);
    let mut target = Connection::open(&path)?;
    rusqlite::backup::Backup::new(conn, &mut target)?.run_to_completion(256, Duration::from_millis(5), None)?;
    drop(target);
    let mut old: Vec<PathBuf> = std::fs::read_dir(dir)
        .map(|it| it.filter_map(|e| e.ok().map(|e| e.path())).filter(|p| p.file_name().and_then(|n| n.to_str()).is_some_and(|n| n.starts_with("dragon-") && n.ends_with(".db"))).collect())
        .unwrap_or_default();
    old.sort();
    while old.len() > keep {
        let _ = std::fs::remove_file(old.remove(0));
    }
    Ok(path)
}

#[cfg(test)]
mod origin_tests {
    use super::origin;

    #[test]
    fn allowed_addresses_are_read_as_a_browser_sends_them() {
        assert_eq!(origin("https://code.rajeevan.dev/").as_deref(), Some("https://code.rajeevan.dev"));
        assert_eq!(origin(" https://Code.Rajeevan.dev/Dragon-Island/ ").as_deref(), Some("https://code.rajeevan.dev"));
        assert_eq!(origin("http://localhost:8000").as_deref(), Some("http://localhost:8000"));
        assert_eq!(origin("code.rajeevan.dev"), None);
        assert_eq!(origin("ftp://x.org"), None);
        assert_eq!(origin("https://"), None);
    }
}

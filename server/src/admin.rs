//! The admin web page: invite keys, families, stats and a backup, on a port of its own.
//!
//! It is off unless `ADMIN_TOKEN` is set. Every API call needs `Authorization: Bearer <token>`. The page
//! keeps the token only for the browser tab. Requests that came through Cloudflare are refused, so the
//! page never works through the tunnel, even if a route to this port were added by mistake.
use crate::{backup, db, invite_hash, util, Shared};
use axum::{
    extract::{Path, Request, State},
    http::{header, HeaderMap, HeaderValue, StatusCode},
    middleware::{self, Next},
    response::{IntoResponse, Response},
    routing::{get, post},
    Json, Router,
};
use serde::Deserialize;
use serde_json::json;
use std::{
    path::PathBuf,
    sync::{Arc, Mutex},
    time::{Duration, Instant},
};
use subtle::ConstantTimeEq;
use tower_http::timeout::TimeoutLayer;

/// The shortest token the server takes: 16 characters.
pub const MIN_TOKEN: usize = 16;
/// After this many wrong tokens in a row, every login waits a minute.
const FAILS: u32 = 5;
const LOCK: Duration = Duration::from_secs(60);

const PAGE: &str = include_str!("admin/index.html");
const SCRIPT: &str = include_str!("admin/admin.js");
const STYLE: &str = include_str!("admin/admin.css");

struct Admin {
    app: Shared,
    token: [u8; 32],
    backups: PathBuf,
    tries: Mutex<(u32, Option<Instant>)>,
}

type AdminState = Arc<Admin>;

/// A new invite key for one family, as the `invite new` command makes it: (key, family, uses, valid until).
pub fn new_invite(conn: &mut rusqlite::Connection, uses: i64) -> Result<(String, i64, String), String> {
    if !(1..=db::MAX_INVITE_USES).contains(&uses) {
        return Err(format!("uses must be 1 to {}", db::MAX_INVITE_USES));
    }
    let key = format!("INV-{}", util::group(&util::crockford(12)));
    let hash = invite_hash(&key).ok_or("could not make a key")?;
    let family = db::new_invite(conn, &hash, uses).map_err(|e| e.to_string())?;
    Ok((key, family, util::date(util::today() + db::INVITE_DAYS)))
}

/// What state an invite is in, for the list.
pub fn invite_state(uses: i64, expires: i64, revoked: bool) -> &'static str {
    if revoked {
        "revoked"
    } else if expires < util::today() {
        "expired"
    } else if uses == 0 {
        "used up"
    } else {
        "open"
    }
}

/// The admin routes. `token` must be at least `MIN_TOKEN` characters.
pub fn router(app: Shared, token: &str, backups: PathBuf) -> Router {
    let state = Arc::new(Admin { app, token: util::sha256(token.as_bytes()), backups, tries: Mutex::new((0, None)) });
    let api = Router::new()
        .route("/api/overview", get(overview))
        .route("/api/invites", post(make_invite))
        .route("/api/families/{id}/revoke", post(revoke))
        .route("/api/families/{id}/purge", post(purge))
        .route("/api/backup", post(backup_now))
        .layer(middleware::from_fn_with_state(state.clone(), login));
    Router::new()
        .route("/", get(|| async { file(PAGE, "text/html; charset=utf-8") }))
        .route("/admin.js", get(|| async { file(SCRIPT, "text/javascript; charset=utf-8") }))
        .route("/admin.css", get(|| async { file(STYLE, "text/css; charset=utf-8") }))
        .merge(api)
        .layer(middleware::from_fn(guard))
        .layer(TimeoutLayer::with_status_code(StatusCode::REQUEST_TIMEOUT, Duration::from_secs(10)))
        .with_state(state)
}

fn file(body: &'static str, kind: &'static str) -> Response {
    ([(header::CONTENT_TYPE, kind)], body).into_response()
}

/// On every answer: no caching, no framing, only our own files. Refuses what came through Cloudflare.
async fn guard(req: Request, next: Next) -> Response {
    let h = req.headers();
    if h.contains_key("cf-connecting-ip") || h.contains_key("cf-ray") || h.contains_key("cdn-loop") {
        return StatusCode::NOT_FOUND.into_response();
    }
    let mut res = next.run(req).await;
    let h = res.headers_mut();
    for (k, v) in [
        ("content-security-policy", "default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'self'; img-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'"),
        ("cache-control", "no-store"),
        ("x-content-type-options", "nosniff"),
        ("referrer-policy", "no-referrer"),
        ("x-frame-options", "DENY"),
    ] {
        h.insert(k, HeaderValue::from_static(v));
    }
    res
}

/// Checks the token. Five wrong ones in a row lock every login for a minute.
async fn login(State(s): State<AdminState>, req: Request, next: Next) -> Response {
    {
        let mut tries = s.tries.lock().unwrap_or_else(|e| e.into_inner());
        if let Some(until) = tries.1 {
            if Instant::now() < until {
                return (StatusCode::TOO_MANY_REQUESTS, Json(json!({ "error": "Too many wrong tokens. Wait a minute." }))).into_response();
            }
            *tries = (0, None);
        }
        let given = bearer(req.headers()).map(|t| util::sha256(t.as_bytes()));
        if !given.is_some_and(|g| bool::from(g.ct_eq(&s.token))) {
            tries.0 += 1;
            if tries.0 >= FAILS {
                tries.1 = Some(Instant::now() + LOCK);
                tracing::warn!("admin: {FAILS} wrong tokens, logins wait a minute");
            }
            return (StatusCode::UNAUTHORIZED, Json(json!({ "error": "Wrong token." }))).into_response();
        }
        *tries = (0, None);
    }
    next.run(req).await
}

fn bearer(h: &HeaderMap) -> Option<&str> {
    h.get(header::AUTHORIZATION)?.to_str().ok()?.strip_prefix("Bearer ")
}

fn fail(e: impl ToString) -> Response {
    (StatusCode::INTERNAL_SERVER_ERROR, Json(json!({ "error": e.to_string() }))).into_response()
}

async fn overview(State(s): State<AdminState>) -> Response {
    let conn = s.app.db();
    let invites = match db::invites(&conn) {
        Ok(rows) => rows
            .into_iter()
            .map(|(family, uses, expires, revoked, records)| json!({ "family": family, "usesLeft": uses, "validUntil": util::date(expires), "records": records, "state": invite_state(uses, expires, revoked) }))
            .collect::<Vec<_>>(),
        Err(e) => return fail(e),
    };
    let stored = match db::read_stats(&conn) {
        Ok(v) => v,
        Err(e) => return fail(e),
    };
    drop(conn);
    // Live numbers instead of the ones written a minute ago.
    let (rooms, players) = s.app.rooms.count();
    let live = s.app.counters.snapshot();
    let mut stats: Vec<(String, i64)> = stored.into_iter().filter(|(n, _)| !n.starts_with("now: ") && !live.iter().any(|(l, _)| l == n)).collect();
    stats.extend(live.into_iter().map(|(n, v)| (n.to_string(), v)));
    Json(json!({ "now": { "rooms": rooms, "players": players }, "stats": stats, "invites": invites, "maxUses": db::MAX_INVITE_USES, "inviteDays": db::INVITE_DAYS })).into_response()
}

#[derive(Deserialize)]
struct NewInvite {
    uses: i64,
}

async fn make_invite(State(s): State<AdminState>, Json(body): Json<NewInvite>) -> Response {
    match new_invite(&mut s.app.db(), body.uses) {
        Ok((key, family, until)) => {
            tracing::info!("admin: invite key made for family {family}");
            Json(json!({ "key": key, "family": family, "uses": body.uses, "validUntil": until })).into_response()
        }
        Err(e) if e.starts_with("uses") => (StatusCode::BAD_REQUEST, Json(json!({ "error": e }))).into_response(),
        Err(e) => fail(e),
    }
}

async fn revoke(State(s): State<AdminState>, Path(id): Path<i64>) -> Response {
    match db::revoke_family(&s.app.db(), id) {
        Ok(true) => {
            tracing::info!("admin: family {id} revoked");
            Json(json!({ "family": id })).into_response()
        }
        Ok(false) => (StatusCode::NOT_FOUND, Json(json!({ "error": format!("No family {id}.") }))).into_response(),
        Err(e) => fail(e),
    }
}

/// Deletes a family's records. Only for a revoked family, so a slip can't delete one that is in use.
async fn purge(State(s): State<AdminState>, Path(id): Path<i64>) -> Response {
    let conn = s.app.db();
    let revoked = db::invites(&conn).map(|rows| rows.iter().any(|r| r.0 == id && r.3));
    match revoked {
        Ok(true) => match db::purge_family(&conn, id) {
            Ok(n) => {
                tracing::info!("admin: {n} record(s) of family {id} deleted");
                Json(json!({ "family": id, "deleted": n })).into_response()
            }
            Err(e) => fail(e),
        },
        Ok(false) => (StatusCode::CONFLICT, Json(json!({ "error": "Revoke the family first." }))).into_response(),
        Err(e) => fail(e),
    }
}

async fn backup_now(State(s): State<AdminState>) -> Response {
    match backup(&s.app.db(), &s.backups, 14) {
        Ok(p) => Json(json!({ "file": p.file_name().map(|n| n.to_string_lossy().to_string()) })).into_response(),
        Err(e) => fail(e),
    }
}

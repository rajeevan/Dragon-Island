//! The admin web page: login, invite keys, families, and that it never answers through the tunnel.
use axum::{body::Body, http::Request, http::StatusCode, Router};
use dragon_server::{admin, db, App, Config};
use http_body_util::BodyExt;
use serde_json::{json, Value};
use tower::ServiceExt;

const TOKEN: &str = "a-long-admin-token-for-tests";

fn page() -> (Router, tempfile::TempDir) {
    let dir = tempfile::tempdir().unwrap();
    let app = App::new(db::open_memory().unwrap(), Config::default());
    (admin::router(app, TOKEN, dir.path().join("backups")), dir)
}

async fn call(r: &Router, method: &str, path: &str, token: Option<&str>, body: Option<Value>, extra: &[(&str, &str)]) -> (StatusCode, Value, axum::http::HeaderMap) {
    let mut req = Request::builder().method(method).uri(path);
    if let Some(t) = token {
        req = req.header("authorization", format!("Bearer {t}"));
    }
    if body.is_some() {
        req = req.header("content-type", "application/json");
    }
    for (k, v) in extra {
        req = req.header(*k, *v);
    }
    let res = r.clone().oneshot(req.body(body.map(|b| Body::from(b.to_string())).unwrap_or_default()).unwrap()).await.unwrap();
    let (status, headers) = (res.status(), res.headers().clone());
    let bytes = res.into_body().collect().await.unwrap().to_bytes();
    (status, serde_json::from_slice(&bytes).unwrap_or(Value::Null), headers)
}

#[tokio::test]
async fn the_page_and_its_files_need_no_token_but_carry_strict_headers() {
    let (r, _d) = page();
    let (status, _, h) = call(&r, "GET", "/", None, None, &[]).await;
    assert_eq!(status, StatusCode::OK);
    assert!(h["content-security-policy"].to_str().unwrap().contains("default-src 'none'"));
    assert_eq!(h["cache-control"], "no-store");
    assert_eq!(call(&r, "GET", "/admin.js", None, None, &[]).await.0, StatusCode::OK);
}

#[tokio::test]
async fn nothing_answers_through_cloudflare() {
    let (r, _d) = page();
    for header in ["cf-connecting-ip", "cf-ray", "cdn-loop"] {
        assert_eq!(call(&r, "GET", "/", None, None, &[(header, "1")]).await.0, StatusCode::NOT_FOUND);
        assert_eq!(call(&r, "GET", "/api/overview", Some(TOKEN), None, &[(header, "1")]).await.0, StatusCode::NOT_FOUND);
    }
}

#[tokio::test]
async fn the_api_needs_the_token_and_locks_after_five_wrong_ones() {
    let (r, _d) = page();
    assert_eq!(call(&r, "GET", "/api/overview", None, None, &[]).await.0, StatusCode::UNAUTHORIZED);
    assert_eq!(call(&r, "GET", "/api/overview", Some(TOKEN), None, &[]).await.0, StatusCode::OK);
    for _ in 0..5 {
        assert_eq!(call(&r, "GET", "/api/overview", Some("wrong-wrong-wrong-wrong"), None, &[]).await.0, StatusCode::UNAUTHORIZED);
    }
    // Now even the right token waits.
    assert_eq!(call(&r, "GET", "/api/overview", Some(TOKEN), None, &[]).await.0, StatusCode::TOO_MANY_REQUESTS);
}

#[tokio::test]
async fn invites_families_and_backup() {
    let (r, dir) = page();
    let t = Some(TOKEN);
    assert_eq!(call(&r, "POST", "/api/invites", t, Some(json!({ "uses": 9 })), &[]).await.0, StatusCode::BAD_REQUEST);
    let (status, key, _) = call(&r, "POST", "/api/invites", t, Some(json!({ "uses": 2 })), &[]).await;
    assert_eq!(status, StatusCode::OK);
    assert!(key["key"].as_str().unwrap().starts_with("INV-"));
    let family = key["family"].as_i64().unwrap();
    let (_, all, _) = call(&r, "GET", "/api/overview", t, None, &[]).await;
    let row = &all["invites"][0];
    assert_eq!((row["family"].as_i64(), row["usesLeft"].as_i64(), row["state"].as_str()), (Some(family), Some(2), Some("open")));
    assert!(all["stats"].as_array().unwrap().iter().any(|s| s[0] == "records"));
    assert!(!all.to_string().contains(key["key"].as_str().unwrap()), "the key is never shown again");

    let purge = format!("/api/families/{family}/purge");
    assert_eq!(call(&r, "POST", &purge, t, Some(json!({})), &[]).await.0, StatusCode::CONFLICT, "only after revoking");
    assert_eq!(call(&r, "POST", &format!("/api/families/{family}/revoke"), t, Some(json!({})), &[]).await.0, StatusCode::OK);
    assert_eq!(call(&r, "POST", "/api/families/999/revoke", t, Some(json!({})), &[]).await.0, StatusCode::NOT_FOUND);
    assert_eq!(call(&r, "GET", "/api/overview", t, None, &[]).await.1["invites"][0]["state"], "revoked");
    assert_eq!(call(&r, "POST", &purge, t, Some(json!({})), &[]).await.0, StatusCode::OK);

    let (status, b, _) = call(&r, "POST", "/api/backup", t, Some(json!({})), &[]).await;
    assert_eq!(status, StatusCode::OK);
    assert!(dir.path().join("backups").join(b["file"].as_str().unwrap()).exists());
}

//! `dragon-server`: runs the server, or one of the admin commands.
use dragon_server::{admin, backup, db, origin, router, util, App, Config, Shared};
use std::{env, io::Read, io::Write, net::SocketAddr, path::PathBuf, process::ExitCode, time::Duration};

const HELP: &str = "dragon-server: the small server for Dragon Island

  dragon-server [serve]                  run the server
  dragon-server health                   exit 0 when the server answers (for Docker)
  dragon-server invite new [--uses N]    make an invite key for one family (N devices, at most 4)
  dragon-server invite list              keys: family, uses left, valid until, records
  dragon-server family revoke <id>       stop a family's passes (no new records or rooms)
  dragon-server family purge <id>        delete every record a revoked family made
  dragon-server stats                    counters only, no ids or addresses
  dragon-server backup [folder]          copy the database now
  dragon-server admin token              print a new random token for ADMIN_TOKEN

Settings (environment):
  DATA_DIR   folder for dragon.db and backups/        (default /data)
  PORT       port to listen on                        (default 8787)
  ORIGINS    allowed web addresses, comma separated   (default https://code.rajeevan.dev,https://rajeevan.github.io)
  POW_BITS   proof of work difficulty                 (default 18)
  TRUST_CF   1: read the visitor's address from Cloudflare's header (default 1)
  HOST       address to listen on                     (default 0.0.0.0)
  ADMIN_TOKEN  turns on the admin web page; at least 16 characters (default: off)
  ADMIN_PORT   port of the admin web page             (default 8788)
  ADMIN_HOST   address of the admin web page          (default: the same as HOST)
";

fn data_dir() -> PathBuf {
    PathBuf::from(env::var("DATA_DIR").unwrap_or_else(|_| "/data".into()))
}

fn port() -> u16 {
    env::var("PORT").ok().and_then(|p| p.parse().ok()).unwrap_or(8787)
}

/// Where to listen: every address in Docker, where only the tunnel's network reaches it; 127.0.0.1 when it runs as a service on the machine.
fn host() -> std::net::IpAddr {
    env::var("HOST").ok().and_then(|h| h.parse().ok()).unwrap_or([0, 0, 0, 0].into())
}

fn open_db() -> rusqlite::Connection {
    let dir = data_dir();
    if let Err(e) = std::fs::create_dir_all(&dir) {
        eprintln!("can't make {}: {e}", dir.display());
        std::process::exit(1);
    }
    match db::open(&dir.join("dragon.db")) {
        Ok(c) => c,
        Err(e) => {
            eprintln!("can't open the database: {e}");
            std::process::exit(1);
        }
    }
}

fn main() -> ExitCode {
    let args: Vec<String> = env::args().skip(1).collect();
    let words: Vec<&str> = args.iter().map(String::as_str).collect();
    let result = match words.as_slice() {
        [] | ["serve"] => serve(),
        ["health"] => health(),
        ["invite", "new", rest @ ..] => invite_new(rest),
        ["invite", "list"] => invite_list(),
        ["family", "revoke", id] => family(id, true),
        ["family", "purge", id] => family(id, false),
        ["stats"] => stats(),
        ["backup"] => backup_now(None),
        ["backup", dir] => backup_now(Some(dir)),
        ["admin", "token"] => {
            println!("{}", util::crockford(32));
            Ok(())
        }
        _ => {
            print!("{HELP}");
            return if words.iter().any(|w| *w == "help" || *w == "--help" || *w == "-h") { ExitCode::SUCCESS } else { ExitCode::from(2) };
        }
    };
    match result {
        Ok(()) => ExitCode::SUCCESS,
        Err(e) => {
            eprintln!("{e}");
            ExitCode::FAILURE
        }
    }
}

type Res = Result<(), String>;

fn serve() -> Res {
    tracing_subscriber::fmt().with_ansi(false).with_env_filter(tracing_subscriber::EnvFilter::try_from_default_env().unwrap_or_else(|_| "info".into())).init();
    let cfg = Config {
        origins: match env::var("ORIGINS") {
            Ok(list) => {
                let mut all = Vec::new();
                for item in list.split(',').map(str::trim).filter(|s| !s.is_empty()) {
                    let o = origin(item).ok_or_else(|| format!("ORIGINS: `{item}` is not a web address such as https://code.rajeevan.dev"))?;
                    all.push(o);
                }
                all
            }
            Err(_) => Config::default().origins,
        },
        pow_bits: env::var("POW_BITS").ok().and_then(|b| b.parse().ok()).unwrap_or(18),
        trust_cf: env::var("TRUST_CF").map(|v| v != "0").unwrap_or(true),
        ..Config::default()
    };
    let token = env::var("ADMIN_TOKEN").ok().map(|t| t.trim().to_string()).filter(|t| !t.is_empty());
    if token.as_ref().is_some_and(|t| t.chars().count() < admin::MIN_TOKEN) {
        return Err(format!("ADMIN_TOKEN must be at least {} characters; `dragon-server admin token` makes one", admin::MIN_TOKEN));
    }
    let app = App::new(open_db(), cfg);
    let runtime = tokio::runtime::Builder::new_multi_thread().worker_threads(2).enable_all().build().map_err(|e| e.to_string())?;
    runtime.block_on(async move {
        tokio::spawn(chores(app.clone()));
        let sweeper = app.clone();
        tokio::spawn(async move {
            let mut every = tokio::time::interval(Duration::from_secs(10));
            loop {
                every.tick().await;
                sweeper.rooms.sweep();
            }
        });
        if let Some(token) = token {
            let admin_port = env::var("ADMIN_PORT").ok().and_then(|p| p.parse().ok()).unwrap_or(8788);
            if admin_port == port() {
                return Err("ADMIN_PORT must differ from PORT".into());
            }
            let admin_host = env::var("ADMIN_HOST").ok().and_then(|h| h.parse().ok()).unwrap_or_else(host);
            let addr = SocketAddr::new(admin_host, admin_port);
            let listener = tokio::net::TcpListener::bind(addr).await.map_err(|e| format!("can't listen on {addr}: {e}"))?;
            tracing::info!("admin page on http://{addr}");
            let page = admin::router(app.clone(), &token, data_dir().join("backups"));
            tokio::spawn(async move {
                if let Err(e) = axum::serve(listener, page).await {
                    tracing::warn!("admin page: {e}");
                }
            });
        }
        let addr = SocketAddr::new(host(), port());
        let listener = tokio::net::TcpListener::bind(addr).await.map_err(|e| format!("can't listen on {addr}: {e}"))?;
        tracing::info!("listening on {addr}");
        axum::serve(listener, router(app).into_make_service_with_connect_info::<SocketAddr>())
            .with_graceful_shutdown(async {
                let _ = tokio::signal::ctrl_c().await;
            })
            .await
            .map_err(|e| e.to_string())
    })
}

/// Every minute: write the counters. Every hour: the daily clean-up and backup, once per day.
async fn chores(app: Shared) {
    let mut minute = tokio::time::interval(Duration::from_secs(60));
    let mut done_day = -1;
    loop {
        minute.tick().await;
        let conn = app.db.lock().unwrap_or_else(|e| e.into_inner());
        let (rooms, connections) = app.rooms.count();
        let mut values = app.counters.snapshot();
        values.push(("now: rooms", rooms as i64));
        values.push(("now: players connected", connections as i64));
        if let Err(e) = db::write_stats(&conn, &values) {
            tracing::warn!("stats: {e}");
        }
        let day = util::today();
        if day != done_day {
            done_day = day;
            match db::clean(&conn) {
                Ok(n) => tracing::info!("clean-up: {n} unused records deleted"),
                Err(e) => tracing::warn!("clean-up: {e}"),
            }
            match backup(&conn, &data_dir().join("backups"), 14) {
                Ok(p) => tracing::info!("backup written to {}", p.display()),
                Err(e) => tracing::warn!("backup: {e}"),
            }
        }
    }
}

/// A tiny HTTP request to our own health route, so the image needs no curl.
fn health() -> Res {
    let mut stream = std::net::TcpStream::connect((if host().is_unspecified() { [127, 0, 0, 1].into() } else { host() }, port())).map_err(|e| e.to_string())?;
    stream.set_read_timeout(Some(Duration::from_secs(3))).ok();
    stream.write_all(b"GET /v1/health HTTP/1.1\r\nHost: localhost\r\nConnection: close\r\n\r\n").map_err(|e| e.to_string())?;
    let mut answer = String::new();
    stream.read_to_string(&mut answer).map_err(|e| e.to_string())?;
    if answer.starts_with("HTTP/1.1 200") {
        Ok(())
    } else {
        Err("the server did not answer ok".into())
    }
}

fn invite_new(rest: &[&str]) -> Res {
    let uses = match rest {
        [] => db::MAX_INVITE_USES,
        ["--uses", n] => n.parse::<i64>().ok().filter(|n| (1..=db::MAX_INVITE_USES).contains(n)).ok_or("--uses must be 1 to 4")?,
        _ => return Err("use: dragon-server invite new [--uses N]".into()),
    };
    let (key, family, until) = admin::new_invite(&mut open_db(), uses)?;
    println!("{key}");
    println!("family {family}, {uses} device(s), valid until {until}. The key is shown only now.");
    Ok(())
}

fn invite_list() -> Res {
    let rows = db::invites(&open_db()).map_err(|e| e.to_string())?;
    println!("family  uses left  valid until  records  state");
    for (family, uses, expires, revoked, records) in rows {
        let state = admin::invite_state(uses, expires, revoked);
        println!("{family:>6}  {uses:>9}  {}  {records:>7}  {state}", util::date(expires));
    }
    Ok(())
}

fn family(id: &str, revoke: bool) -> Res {
    let id: i64 = id.parse().map_err(|_| "the family id is a number")?;
    let conn = open_db();
    if revoke {
        if !db::revoke_family(&conn, id).map_err(|e| e.to_string())? {
            return Err(format!("no family {id}"));
        }
        println!("family {id} revoked: no new records or rooms. Their progress still syncs. `family purge {id}` deletes it.");
    } else {
        let n = db::purge_family(&conn, id).map_err(|e| e.to_string())?;
        println!("{n} record(s) of family {id} deleted");
    }
    Ok(())
}

fn stats() -> Res {
    for (name, value) in db::read_stats(&open_db()).map_err(|e| e.to_string())? {
        println!("{name:<40} {value}");
    }
    Ok(())
}

fn backup_now(dir: Option<&str>) -> Res {
    let dir = dir.map(PathBuf::from).unwrap_or_else(|| data_dir().join("backups"));
    let path = backup(&open_db(), &dir, 14).map_err(|e| e.to_string())?;
    println!("backup written to {}", path.display());
    Ok(())
}

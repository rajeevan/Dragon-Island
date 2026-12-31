//! The SQLite file: schema, and every query the server and the admin commands use.
//! It holds only hashes, ciphertext, counters and days. Nothing in it names a child or a family.
use crate::util::{sha256, today};
use rusqlite::{params, Connection, OptionalExtension};
use std::path::Path;

pub const SCHEMA_VERSION: i64 = 1;
/// At most this many devices sync one record.
pub const MAX_DEVICES: i64 = 8;
/// At most this many devices can redeem one invite key.
pub const MAX_INVITE_USES: i64 = 4;
/// An invite key is valid this many days after it was made (1 month).
pub const INVITE_DAYS: i64 = 31;
/// Records nobody has read or written for this long are deleted.
pub const KEEP_UNUSED_DAYS: i64 = 400;
/// The old auth hash after a PIN change is kept this long, only to answer "rekeyed".
pub const KEEP_OLD_AUTH_DAYS: i64 = 30;

const SCHEMA: &str = "
CREATE TABLE IF NOT EXISTS families (
  id           INTEGER PRIMARY KEY,
  created_day  INTEGER NOT NULL,
  revoked      INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS sync (
  rid          BLOB    PRIMARY KEY,
  auth         BLOB    NOT NULL,
  rev          INTEGER NOT NULL,
  blob         BLOB    NOT NULL,
  created_day  INTEGER NOT NULL,
  touched_day  INTEGER NOT NULL,
  fails        INTEGER NOT NULL DEFAULT 0,
  locked_until INTEGER NOT NULL DEFAULT 0,
  prev_auth    BLOB,
  prev_until   INTEGER,
  family_id    INTEGER NOT NULL REFERENCES families(id)
);
CREATE TABLE IF NOT EXISTS devices (
  rid          BLOB    NOT NULL REFERENCES sync(rid) ON DELETE CASCADE,
  n            INTEGER NOT NULL,
  token        BLOB    NOT NULL UNIQUE,
  added_day    INTEGER NOT NULL,
  PRIMARY KEY (rid, n)
);
CREATE TABLE IF NOT EXISTS passes (
  hash         BLOB    PRIMARY KEY,
  family_id    INTEGER NOT NULL REFERENCES families(id),
  created_day  INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS invites (
  hash         BLOB    PRIMARY KEY,
  uses_left    INTEGER NOT NULL,
  expires_day  INTEGER NOT NULL,
  family_id    INTEGER NOT NULL REFERENCES families(id)
);
CREATE TABLE IF NOT EXISTS stats (name TEXT PRIMARY KEY, value INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY, value TEXT NOT NULL);
";

/// Opens (and if needed creates) the database with the settings the plan asks for.
pub fn open(path: &Path) -> rusqlite::Result<Connection> {
    let conn = Connection::open(path)?;
    setup(&conn)?;
    Ok(conn)
}

pub fn open_memory() -> rusqlite::Result<Connection> {
    let conn = Connection::open_in_memory()?;
    setup(&conn)?;
    Ok(conn)
}

fn setup(conn: &Connection) -> rusqlite::Result<()> {
    conn.execute_batch(
        "PRAGMA journal_mode = WAL;
         PRAGMA synchronous = NORMAL;
         PRAGMA secure_delete = ON;
         PRAGMA foreign_keys = ON;
         PRAGMA busy_timeout = 5000;",
    )?;
    conn.execute_batch(SCHEMA)?;
    let version: Option<String> = conn.query_row("SELECT value FROM meta WHERE key = 'schema'", [], |r| r.get(0)).optional()?;
    match version.map(|v| v.parse::<i64>().unwrap_or(0)) {
        None => {
            conn.execute("INSERT INTO meta (key, value) VALUES ('schema', ?1)", [SCHEMA_VERSION.to_string()])?;
        }
        Some(v) if v > SCHEMA_VERSION => {
            return Err(rusqlite::Error::InvalidParameterName(format!(
                "the database is from a newer server (schema {v}); update dragon-server"
            )))
        }
        Some(_) => {} // later schema versions add their migrations here
    }
    Ok(())
}

/// One sync record, without its blob.
pub struct Record {
    pub auth: [u8; 32],
    pub rev: i64,
    pub fails: i64,
    pub locked_until: i64,
    pub prev_auth: Option<[u8; 32]>,
    pub prev_until: Option<i64>,
}

fn arr32(v: Vec<u8>) -> [u8; 32] {
    let mut a = [0u8; 32];
    if v.len() == 32 {
        a.copy_from_slice(&v);
    }
    a
}

pub fn record(conn: &Connection, rid: &[u8]) -> rusqlite::Result<Option<Record>> {
    conn.query_row(
        "SELECT auth, rev, fails, locked_until, prev_auth, prev_until FROM sync WHERE rid = ?1",
        [rid],
        |r| {
            Ok(Record {
                auth: arr32(r.get(0)?),
                rev: r.get(1)?,
                fails: r.get(2)?,
                locked_until: r.get(3)?,
                prev_auth: r.get::<_, Option<Vec<u8>>>(4)?.map(arr32),
                prev_until: r.get(5)?,
            })
        },
    )
    .optional()
}

pub fn blob(conn: &Connection, rid: &[u8]) -> rusqlite::Result<Vec<u8>> {
    conn.execute("UPDATE sync SET touched_day = ?2 WHERE rid = ?1", params![rid, today()])?;
    conn.query_row("SELECT blob FROM sync WHERE rid = ?1", [rid], |r| r.get(0))
}

/// Makes a new record with its first device. False when the record exists already.
pub fn create(conn: &mut Connection, rid: &[u8], auth: &[u8; 32], blob: &[u8], family: i64, device: &[u8; 32]) -> rusqlite::Result<bool> {
    let tx = conn.transaction()?;
    let day = today();
    let added = tx.execute(
        "INSERT OR IGNORE INTO sync (rid, auth, rev, blob, created_day, touched_day, family_id) VALUES (?1, ?2, 1, ?3, ?4, ?4, ?5)",
        params![rid, auth.as_slice(), blob, day, family],
    )?;
    if added == 0 {
        return Ok(false);
    }
    tx.execute("INSERT INTO devices (rid, n, token, added_day) VALUES (?1, 1, ?2, ?3)", params![rid, sha256(device).as_slice(), day])?;
    tx.commit()?;
    Ok(true)
}

/// Saves a new blob when `base` is still the current revision. Returns the new revision, or Err(current).
pub fn save(conn: &Connection, rid: &[u8], base: i64, blob: &[u8]) -> rusqlite::Result<Result<i64, i64>> {
    let changed = conn.execute(
        "UPDATE sync SET blob = ?3, rev = rev + 1, touched_day = ?4 WHERE rid = ?1 AND rev = ?2",
        params![rid, base, blob, today()],
    )?;
    if changed == 1 {
        return Ok(Ok(base + 1));
    }
    let current: i64 = conn.query_row("SELECT rev FROM sync WHERE rid = ?1", [rid], |r| r.get(0))?;
    Ok(Err(current))
}

/// After a PIN change: a new auth hash and blob, the old hash kept to answer "rekeyed",
/// and every device except this one removed.
pub fn rekey(conn: &mut Connection, rid: &[u8], base: i64, auth: &[u8; 32], blob: &[u8], keep_device: &[u8; 32]) -> rusqlite::Result<Result<i64, i64>> {
    let tx = conn.transaction()?;
    let day = today();
    let changed = tx.execute(
        "UPDATE sync SET prev_auth = auth, prev_until = ?5, auth = ?3, blob = ?4, rev = rev + 1, touched_day = ?6, fails = 0, locked_until = 0
         WHERE rid = ?1 AND rev = ?2",
        params![rid, base, auth.as_slice(), blob, day + KEEP_OLD_AUTH_DAYS, day],
    )?;
    if changed != 1 {
        let current: i64 = tx.query_row("SELECT rev FROM sync WHERE rid = ?1", [rid], |r| r.get(0))?;
        return Ok(Err(current));
    }
    tx.execute("DELETE FROM devices WHERE rid = ?1 AND token <> ?2", params![rid, sha256(keep_device).as_slice()])?;
    tx.commit()?;
    Ok(Ok(base + 1))
}

pub fn delete(conn: &Connection, rid: &[u8]) -> rusqlite::Result<()> {
    conn.execute("DELETE FROM sync WHERE rid = ?1", [rid])?;
    Ok(())
}

/// A wrong PIN: counts it, and locks for 1, 2, 4 ... minutes after the 5th, up to a day.
pub fn fail(conn: &Connection, rid: &[u8], fails_before: i64, now: i64) -> rusqlite::Result<()> {
    let fails = fails_before + 1;
    let locked_until = if fails >= 5 { now + (60i64 << (fails - 5).min(11)).min(86_400) } else { 0 };
    conn.execute("UPDATE sync SET fails = ?2, locked_until = ?3 WHERE rid = ?1", params![rid, fails, locked_until])?;
    Ok(())
}

pub fn reset_fails(conn: &Connection, rid: &[u8]) -> rusqlite::Result<()> {
    conn.execute("UPDATE sync SET fails = 0, locked_until = 0 WHERE rid = ?1 AND fails > 0", [rid])?;
    Ok(())
}

pub fn device_known(conn: &Connection, rid: &[u8], token: &[u8; 32]) -> rusqlite::Result<bool> {
    conn.query_row("SELECT 1 FROM devices WHERE rid = ?1 AND token = ?2", params![rid, sha256(token).as_slice()], |_| Ok(()))
        .optional()
        .map(|o| o.is_some())
}

/// Adds a device. Returns its number, or None when the record already has the most devices.
pub fn add_device(conn: &Connection, rid: &[u8], token: &[u8; 32]) -> rusqlite::Result<Option<i64>> {
    let hash = sha256(token);
    if let Some(n) = conn
        .query_row("SELECT n FROM devices WHERE rid = ?1 AND token = ?2", params![rid, hash.as_slice()], |r| r.get(0))
        .optional()?
    {
        return Ok(Some(n));
    }
    let (count, top): (i64, i64) = conn.query_row("SELECT count(*), coalesce(max(n), 0) FROM devices WHERE rid = ?1", [rid], |r| Ok((r.get(0)?, r.get(1)?)))?;
    if count >= MAX_DEVICES {
        return Ok(None);
    }
    conn.execute("INSERT INTO devices (rid, n, token, added_day) VALUES (?1, ?2, ?3, ?4)", params![rid, top + 1, hash.as_slice(), today()])?;
    Ok(Some(top + 1))
}

pub fn devices(conn: &Connection, rid: &[u8]) -> rusqlite::Result<Vec<(i64, i64)>> {
    let mut stmt = conn.prepare("SELECT n, added_day FROM devices WHERE rid = ?1 ORDER BY n")?;
    let rows = stmt.query_map([rid], |r| Ok((r.get(0)?, r.get(1)?)))?;
    rows.collect()
}

pub fn remove_device(conn: &Connection, rid: &[u8], n: i64) -> rusqlite::Result<bool> {
    Ok(conn.execute("DELETE FROM devices WHERE rid = ?1 AND n = ?2", params![rid, n])? == 1)
}

/// The family of a device pass, when the pass is known and the family is not revoked.
pub fn pass_family(conn: &Connection, pass: &[u8; 32]) -> rusqlite::Result<Option<i64>> {
    conn.query_row(
        "SELECT p.family_id FROM passes p JOIN families f ON f.id = p.family_id WHERE p.hash = ?1 AND f.revoked = 0",
        [sha256(pass).as_slice()],
        |r| r.get(0),
    )
    .optional()
}

/// Makes a family and an invite key for it. Returns (family id, key hash) — the caller shows the key once.
pub fn new_invite(conn: &mut Connection, key_hash: &[u8; 32], uses: i64) -> rusqlite::Result<i64> {
    let tx = conn.transaction()?;
    let day = today();
    tx.execute("INSERT INTO families (created_day) VALUES (?1)", [day])?;
    let family = tx.last_insert_rowid();
    tx.execute(
        "INSERT INTO invites (hash, uses_left, expires_day, family_id) VALUES (?1, ?2, ?3, ?4)",
        params![key_hash.as_slice(), uses.clamp(1, MAX_INVITE_USES), day + INVITE_DAYS, family],
    )?;
    tx.commit()?;
    Ok(family)
}

/// Uses one redemption of an invite key and stores the hash of a new device pass.
/// False when the key is unknown, used up, expired or its family is revoked.
pub fn redeem(conn: &mut Connection, key_hash: &[u8; 32], pass: &[u8; 32]) -> rusqlite::Result<bool> {
    let tx = conn.transaction()?;
    let family: Option<i64> = tx
        .query_row(
            "SELECT i.family_id FROM invites i JOIN families f ON f.id = i.family_id
             WHERE i.hash = ?1 AND i.uses_left > 0 AND i.expires_day >= ?2 AND f.revoked = 0",
            params![key_hash.as_slice(), today()],
            |r| r.get(0),
        )
        .optional()?;
    let Some(family) = family else { return Ok(false) };
    tx.execute("UPDATE invites SET uses_left = uses_left - 1 WHERE hash = ?1", [key_hash.as_slice()])?;
    tx.execute("INSERT INTO passes (hash, family_id, created_day) VALUES (?1, ?2, ?3)", params![sha256(pass).as_slice(), family, today()])?;
    tx.commit()?;
    Ok(true)
}

/// A row for `invite list`: (family, uses left, expires day, revoked, records).
pub type InviteRow = (i64, i64, i64, bool, i64);

pub fn invites(conn: &Connection) -> rusqlite::Result<Vec<InviteRow>> {
    let mut stmt = conn.prepare(
        "SELECT i.family_id, i.uses_left, i.expires_day, f.revoked, (SELECT count(*) FROM sync s WHERE s.family_id = f.id)
         FROM invites i JOIN families f ON f.id = i.family_id ORDER BY i.family_id",
    )?;
    let rows = stmt.query_map([], |r| Ok((r.get(0)?, r.get(1)?, r.get(2)?, r.get::<_, i64>(3)? != 0, r.get(4)?)))?;
    rows.collect()
}

pub fn revoke_family(conn: &Connection, family: i64) -> rusqlite::Result<bool> {
    Ok(conn.execute("UPDATE families SET revoked = 1 WHERE id = ?1", [family])? == 1)
}

/// Deletes every record a family made. Returns how many.
pub fn purge_family(conn: &Connection, family: i64) -> rusqlite::Result<usize> {
    conn.execute("DELETE FROM sync WHERE family_id = ?1", [family])
}

/// The daily clean-up from the plan. Returns the number of records deleted.
pub fn clean(conn: &Connection) -> rusqlite::Result<usize> {
    let day = today();
    let gone = conn.execute("DELETE FROM sync WHERE touched_day < ?1", [day - KEEP_UNUSED_DAYS])?;
    conn.execute("UPDATE sync SET prev_auth = NULL, prev_until = NULL WHERE prev_until < ?1", [day])?;
    conn.execute("DELETE FROM invites WHERE expires_day < ?1", [day - 365])?;
    conn.execute_batch("PRAGMA wal_checkpoint(TRUNCATE);")?;
    Ok(gone)
}

/// Size of the database in bytes, for the hard cap.
pub fn size(conn: &Connection) -> rusqlite::Result<i64> {
    conn.query_row("SELECT page_count * page_size FROM pragma_page_count(), pragma_page_size()", [], |r| r.get(0))
}

pub fn write_stats(conn: &Connection, values: &[(&str, i64)]) -> rusqlite::Result<()> {
    for (name, value) in values {
        conn.execute("INSERT INTO stats (name, value) VALUES (?1, ?2) ON CONFLICT(name) DO UPDATE SET value = ?2", params![name, value])?;
    }
    Ok(())
}

/// Counts for `stats`: what the server last wrote, plus totals from the tables.
pub fn read_stats(conn: &Connection) -> rusqlite::Result<Vec<(String, i64)>> {
    let mut out: Vec<(String, i64)> = Vec::new();
    for (name, sql) in [
        ("records", "SELECT count(*) FROM sync"),
        ("devices", "SELECT count(*) FROM devices"),
        ("families", "SELECT count(*) FROM families WHERE revoked = 0"),
        ("families revoked", "SELECT count(*) FROM families WHERE revoked = 1"),
        ("records locked now", "SELECT count(*) FROM sync WHERE locked_until > strftime('%s','now')"),
    ] {
        out.push((name.into(), conn.query_row(sql, [], |r| r.get(0))?));
    }
    out.push(("database bytes".into(), size(conn)?));
    let mut stmt = conn.prepare("SELECT name, value FROM stats ORDER BY name")?;
    for row in stmt.query_map([], |r| Ok((r.get::<_, String>(0)?, r.get::<_, i64>(1)?)))? {
        out.push(row?);
    }
    Ok(out)
}

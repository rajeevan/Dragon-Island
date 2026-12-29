//! Abuse prevention that lives in memory: limits per IP address, the proof of work, and counters.
//! IP addresses are only kept here, in a table of fixed size, and never written anywhere.
use crate::util::{b64, now, random, sha256};
use hmac::{Hmac, Mac};
use sha2::Sha256;
use std::collections::HashMap;
use std::net::IpAddr;
use std::sync::atomic::{AtomicI64, Ordering};
use std::sync::Mutex;

/// The kinds of limits per IP address: (requests allowed, window in seconds).
#[derive(Clone, Copy, PartialEq, Eq, Hash, Debug)]
pub enum Limit {
    /// Any sync request: 30 a minute.
    Sync,
    /// New records and rooms: 10 an hour.
    Create,
    /// Invite keys tried: 10 an hour.
    Invite,
    /// Joins of rooms that don't exist: 20 an hour.
    Join,
}

impl Limit {
    fn rule(self) -> (u32, i64) {
        match self {
            Limit::Sync => (30, 60),
            Limit::Create => (10, 3600),
            Limit::Invite => (10, 3600),
            Limit::Join => (20, 3600),
        }
    }
}

/// At most this many addresses are remembered. When full, the ones not seen for longest are dropped.
const MAX_ADDRESSES: usize = 50_000;

#[derive(Default)]
pub struct Limits {
    table: Mutex<HashMap<(IpAddr, Limit), (i64, u32)>>,
}

impl Limits {
    /// Counts one use, and says whether it is within the limit.
    pub fn allow(&self, ip: IpAddr, kind: Limit) -> bool {
        let (max, window) = kind.rule();
        let t = now();
        let mut table = self.table.lock().unwrap_or_else(|e| e.into_inner());
        if table.len() >= MAX_ADDRESSES && !table.contains_key(&(ip, kind)) {
            let cutoff = t - 3600;
            table.retain(|_, (start, _)| *start > cutoff);
            if table.len() >= MAX_ADDRESSES {
                // Still full: forget the oldest half.
                let mut starts: Vec<i64> = table.values().map(|(s, _)| *s).collect();
                starts.sort_unstable();
                let middle = starts[starts.len() / 2];
                table.retain(|_, (start, _)| *start > middle);
            }
        }
        let entry = table.entry((ip, kind)).or_insert((t, 0));
        if t - entry.0 >= window {
            *entry = (t, 0);
        }
        entry.1 += 1;
        entry.1 <= max
    }
}

type HmacSha256 = Hmac<Sha256>;

/// The proof of work: a challenge signed by the server, which the game must find a number for.
pub struct Work {
    secret: [u8; 32],
    pub bits: u32,
    used: Mutex<HashMap<String, i64>>,
}

/// A challenge is valid this long.
const WORK_SECONDS: i64 = 120;

impl Work {
    pub fn new(bits: u32) -> Self {
        Work { secret: random(), bits, used: Mutex::new(HashMap::new()) }
    }

    fn sign(&self, body: &[u8]) -> [u8; 16] {
        let mut mac = HmacSha256::new_from_slice(&self.secret).expect("any key length works");
        mac.update(body);
        let full = mac.finalize().into_bytes();
        let mut out = [0u8; 16];
        out.copy_from_slice(&full[..16]);
        out
    }

    /// A new challenge: expiry, random bytes and a signature, as base64url.
    pub fn challenge(&self) -> String {
        let mut body = Vec::with_capacity(40);
        body.extend_from_slice(&(now() + WORK_SECONDS).to_be_bytes());
        body.extend_from_slice(&random::<16>());
        let sig = self.sign(&body);
        body.extend_from_slice(&sig);
        b64(&body)
    }

    /// Checks `<challenge>.<number>`: signed by this server, not expired, not used before,
    /// and SHA-256 of the whole text starts with `bits` zero bits. A good answer can't be used again.
    pub fn check(&self, answer: &str) -> bool {
        let Some((challenge, number)) = answer.split_once('.') else { return false };
        if number.is_empty() || number.len() > 20 || !number.bytes().all(|b| b.is_ascii_digit()) {
            return false;
        }
        let Some(body) = crate::util::unb64(challenge, 40) else { return false };
        let (signed, sig) = body.split_at(24);
        if !bool::from(subtle::ConstantTimeEq::ct_eq(&self.sign(signed)[..], sig)) {
            return false;
        }
        let expires = i64::from_be_bytes(signed[..8].try_into().unwrap_or([0; 8]));
        let t = now();
        if expires < t || !leading_zero_bits(&sha256(answer.as_bytes()), self.bits) {
            return false;
        }
        let mut used = self.used.lock().unwrap_or_else(|e| e.into_inner());
        used.retain(|_, until| *until >= t);
        used.insert(challenge.to_string(), expires).is_none()
    }
}

pub fn leading_zero_bits(hash: &[u8], bits: u32) -> bool {
    let mut left = bits;
    for byte in hash {
        if left == 0 {
            return true;
        }
        if left >= 8 {
            if *byte != 0 {
                return false;
            }
            left -= 8;
        } else {
            return byte >> (8 - left) == 0;
        }
    }
    left == 0
}

/// Finds an answer for a challenge, as the game does. Used by tests and `dragon-server work`.
pub fn solve(challenge: &str, bits: u32) -> String {
    (0u64..).map(|n| format!("{challenge}.{n}")).find(|a| leading_zero_bits(&sha256(a.as_bytes()), bits)).unwrap_or_default()
}

/// Counters only, no ids or addresses. The server writes them to the `stats` table every minute.
#[derive(Default)]
pub struct Counters {
    pub requests: AtomicI64,
    pub wrong_pin: AtomicI64,
    pub locked: AtomicI64,
    pub refused_limit: AtomicI64,
    pub refused_origin: AtomicI64,
    pub refused_work: AtomicI64,
    pub refused_invite: AtomicI64,
    pub records_made: AtomicI64,
    pub invites_redeemed: AtomicI64,
    pub rooms_made: AtomicI64,
}

impl Counters {
    pub fn add(counter: &AtomicI64) {
        counter.fetch_add(1, Ordering::Relaxed);
    }

    pub fn snapshot(&self) -> Vec<(&'static str, i64)> {
        let g = |c: &AtomicI64| c.load(Ordering::Relaxed);
        vec![
            ("since start: requests", g(&self.requests)),
            ("since start: wrong PIN", g(&self.wrong_pin)),
            ("since start: refused, locked", g(&self.locked)),
            ("since start: refused, rate limit", g(&self.refused_limit)),
            ("since start: refused, origin", g(&self.refused_origin)),
            ("since start: refused, proof of work", g(&self.refused_work)),
            ("since start: refused, invite key", g(&self.refused_invite)),
            ("since start: records made", g(&self.records_made)),
            ("since start: invite keys redeemed", g(&self.invites_redeemed)),
            ("since start: rooms made", g(&self.rooms_made)),
        ]
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn work_is_checked_and_used_once() {
        let work = Work::new(8);
        let answer = solve(&work.challenge(), 8);
        assert!(work.check(&answer));
        assert!(!work.check(&answer), "a challenge works only once");
        assert!(!work.check("abc.1"));
        let other = Work::new(8);
        assert!(!other.check(&solve(&work.challenge(), 8)), "only this server's challenges count");
    }

    #[test]
    fn zero_bits() {
        assert!(leading_zero_bits(&[0, 0x0f], 12));
        assert!(!leading_zero_bits(&[0, 0x1f], 12));
        assert!(leading_zero_bits(&[0xff], 0));
    }

    #[test]
    fn limits_count_per_address() {
        let limits = Limits::default();
        let a: IpAddr = "10.0.0.1".parse().unwrap();
        let b: IpAddr = "10.0.0.2".parse().unwrap();
        for _ in 0..10 {
            assert!(limits.allow(a, Limit::Create));
        }
        assert!(!limits.allow(a, Limit::Create));
        assert!(limits.allow(b, Limit::Create));
        assert!(limits.allow(a, Limit::Sync));
    }
}

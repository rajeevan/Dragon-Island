//! Small helpers: hashing, encoding, time and random codes.
use base64::{engine::general_purpose::URL_SAFE_NO_PAD, Engine};
use rand::RngCore;
use sha2::{Digest, Sha256};
use std::time::{SystemTime, UNIX_EPOCH};

pub fn sha256(data: &[u8]) -> [u8; 32] {
    Sha256::digest(data).into()
}

pub fn b64(data: &[u8]) -> String {
    URL_SAFE_NO_PAD.encode(data)
}

/// Decodes base64url without padding, and only when the result has exactly `len` bytes.
pub fn unb64(text: &str, len: usize) -> Option<Vec<u8>> {
    let bytes = URL_SAFE_NO_PAD.decode(text.trim()).ok()?;
    (bytes.len() == len).then_some(bytes)
}

pub fn random<const N: usize>() -> [u8; N] {
    let mut out = [0u8; N];
    rand::rng().fill_bytes(&mut out);
    out
}

/// Seconds since 1970.
pub fn now() -> i64 {
    SystemTime::now().duration_since(UNIX_EPOCH).map(|d| d.as_secs() as i64).unwrap_or(0)
}

/// Days since 1970. The database keeps days, not exact times, on purpose.
pub fn today() -> i64 {
    now() / 86_400
}

/// A day number as `YYYY-MM-DD` (UTC).
pub fn date(day: i64) -> String {
    // Howard Hinnant's civil-from-days.
    let z = day + 719_468;
    let era = z.div_euclid(146_097);
    let doe = z - era * 146_097;
    let yoe = (doe - doe / 1460 + doe / 36_524 - doe / 146_096) / 365;
    let doy = doe - (365 * yoe + yoe / 4 - yoe / 100);
    let mp = (5 * doy + 2) / 153;
    let d = doy - (153 * mp + 2) / 5 + 1;
    let m = if mp < 10 { mp + 3 } else { mp - 9 };
    let y = yoe + era * 400 + i64::from(m <= 2);
    format!("{y:04}-{m:02}-{d:02}")
}

const CROCKFORD: &[u8; 32] = b"0123456789ABCDEFGHJKMNPQRSTVWXYZ";

/// `chars` random Crockford base32 characters (5 bits each).
pub fn crockford(chars: usize) -> String {
    let mut out = String::with_capacity(chars);
    let mut rng = rand::rng();
    for _ in 0..chars {
        out.push(CROCKFORD[(rng.next_u32() & 31) as usize] as char);
    }
    out
}

/// Reads a code the way a person might type it: any case, with or without dashes and spaces,
/// and I or L for 1, O for 0. Returns None for anything else.
pub fn normalize_code(text: &str) -> Option<String> {
    let mut out = String::new();
    for c in text.chars() {
        let c = match c.to_ascii_uppercase() {
            '-' | ' ' => continue,
            'I' | 'L' => '1',
            'O' => '0',
            c if CROCKFORD.contains(&(c as u8)) && c.is_ascii() => c,
            _ => return None,
        };
        out.push(c);
    }
    Some(out)
}

/// Groups a code in fours with dashes: `7KQMX2PA9FDE` → `7KQM-X2PA-9FDE`.
pub fn group(code: &str) -> String {
    code.as_bytes().chunks(4).map(|c| std::str::from_utf8(c).unwrap_or("")).collect::<Vec<_>>().join("-")
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn codes_read_like_people_type_them() {
        assert_eq!(normalize_code("7kqm-x2pa 9fde").as_deref(), Some("7KQMX2PA9FDE"));
        assert_eq!(normalize_code("OIL").as_deref(), Some("011"));
        assert_eq!(normalize_code("7KQM!").as_deref(), None);
        assert_eq!(group("7KQMX2PA9FDE"), "7KQM-X2PA-9FDE");
        assert_eq!(crockford(12).len(), 12);
        assert_eq!(date(0), "1970-01-01");
        assert_eq!(date(20_816), "2026-12-29");
    }
}

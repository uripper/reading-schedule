//! Recovery keys can be moved between devices without accepting short input.
use super::credentials::{parse_recovery_key, recovery_key_text};
use super::crypto::new_recovery_key;

#[test]
fn recovery_key_round_trips_as_url_safe_text() {
    let key = new_recovery_key();
    let text = recovery_key_text(&key);
    assert_eq!(parse_recovery_key(&text).unwrap(), key);
    assert!(!text.contains('='));
}

#[test]
fn malformed_recovery_key_is_rejected() {
    assert!(parse_recovery_key("short").is_err());
    assert!(parse_recovery_key("a key with spaces").is_err());
}

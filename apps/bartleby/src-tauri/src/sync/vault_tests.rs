//! A vault read yields at most one positive-version snapshot.
use reqwest::StatusCode;

use super::vault::{failure_message, parse_vault_rows};

#[test]
fn parses_missing_or_single_vault() {
    assert!(parse_vault_rows("[]").unwrap().is_none());
    let row = parse_vault_rows(r#"[{"version":2,"ciphertext":"v2:encoded"}]"#)
        .unwrap()
        .unwrap();
    assert_eq!(row.version, 2);
    assert_eq!(row.snapshot, "v2:encoded");
}

#[test]
fn rejects_multiple_or_invalid_vaults() {
    assert!(
        parse_vault_rows(r#"[{"version":1,"ciphertext":"x"},{"version":2,"ciphertext":"y"}]"#)
            .is_err()
    );
    assert!(parse_vault_rows(r#"[{"version":0,"ciphertext":"x"}]"#).is_err());
}

#[test]
fn a_conflicting_upload_asks_the_reader_to_sync_again() {
    assert_eq!(
        failure_message("Unable to upload the cloud copy", StatusCode::CONFLICT),
        "Another device synced first. Sync again to combine the changes."
    );
    assert_eq!(
        failure_message(
            "Unable to upload the cloud copy",
            StatusCode::BAD_GATEWAY
        ),
        "Unable to upload the cloud copy (HTTP 502)."
    );
}

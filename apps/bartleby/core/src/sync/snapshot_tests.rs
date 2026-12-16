//! A cloud copy opens on any device signed in to the account.
use serde_json::json;

use super::snapshot::{decode_snapshot, encode_snapshot};

#[test]
fn a_snapshot_opens_without_a_key() {
    let library = json!({"books": [{"title": "Bartleby, the Scrivener"}]});
    let encoded = encode_snapshot(&library).unwrap();
    assert_eq!(decode_snapshot(&encoded).unwrap(), library);
}

#[test]
fn a_damaged_snapshot_is_rejected() {
    let encoded = encode_snapshot(&json!({"books": []})).unwrap();
    assert!(decode_snapshot(&encoded[..encoded.len() / 2]).is_err());
    assert!(decode_snapshot("v2:not base64").is_err());
}

#[test]
fn an_unknown_format_asks_for_an_update() {
    assert_eq!(
        decode_snapshot("v9:future"),
        Err("The cloud copy needs a newer version of Bartleby. Update to sync.".to_string())
    );
}

#[test]
fn an_old_encrypted_copy_explains_how_to_replace_it() {
    let error = decode_snapshot("v1:opaque").unwrap_err();
    assert!(error.contains("Delete Bartleby cloud data"), "{error}");
}

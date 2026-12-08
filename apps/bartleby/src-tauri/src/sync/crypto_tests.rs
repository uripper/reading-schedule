//! Vault encryption must bind the account and version to the payload.
use serde_json::json;

use super::crypto::{decrypt_snapshot, encrypt_snapshot, new_recovery_key, VaultAddress};

const USER: &str = "3baf7e88-91bd-4810-98cc-c2c03d78fb0e";

#[test]
fn encrypted_snapshot_round_trips_without_plaintext() {
    let key = new_recovery_key();
    let snapshot = json!({"books": [{"title": "Secret title"}]});
    let ciphertext = encrypt_snapshot(
        &snapshot,
        &key,
        VaultAddress {
            user_id: USER,
            version: 4,
        },
    )
    .unwrap();
    assert!(!ciphertext.contains("Secret title"));
    assert_eq!(
        decrypt_snapshot(
            &ciphertext,
            &key,
            VaultAddress {
                user_id: USER,
                version: 4
            }
        )
        .unwrap(),
        snapshot
    );
}

#[test]
fn wrong_key_or_changed_account_or_version_cannot_decrypt() {
    let key = new_recovery_key();
    let ciphertext = encrypt_snapshot(
        &json!({"books": []}),
        &key,
        VaultAddress {
            user_id: USER,
            version: 4,
        },
    )
    .unwrap();
    assert!(decrypt_snapshot(
        &ciphertext,
        &new_recovery_key(),
        VaultAddress {
            user_id: USER,
            version: 4
        }
    )
    .is_err());
    assert!(decrypt_snapshot(
        &ciphertext,
        &key,
        VaultAddress {
            user_id: "another-user",
            version: 4
        }
    )
    .is_err());
    assert!(decrypt_snapshot(
        &ciphertext,
        &key,
        VaultAddress {
            user_id: USER,
            version: 5
        }
    )
    .is_err());
}

#[test]
fn tampering_with_ciphertext_is_rejected() {
    let key = new_recovery_key();
    let mut ciphertext = encrypt_snapshot(
        &json!({"books": []}),
        &key,
        VaultAddress {
            user_id: USER,
            version: 4,
        },
    )
    .unwrap()
    .into_bytes();
    let last = ciphertext.last_mut().unwrap();
    *last = if *last == b'A' { b'B' } else { b'A' };
    assert!(decrypt_snapshot(
        &String::from_utf8(ciphertext).unwrap(),
        &key,
        VaultAddress {
            user_id: USER,
            version: 4
        }
    )
    .is_err());
}

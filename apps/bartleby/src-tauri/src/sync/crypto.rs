//! Compresses and authenticates vault snapshots before they leave the device.
use std::io::{Read, Write};

use base64::{engine::general_purpose::STANDARD, Engine};
use chacha20poly1305::{
    aead::{Aead, Generate, Key, Payload},
    KeyInit, XChaCha20Poly1305, XNonce,
};
use flate2::{read::GzDecoder, write::GzEncoder, Compression};
use serde_json::Value;
use uuid::Uuid;

const FORMAT_PREFIX: &str = "v1:";
const NONCE_BYTES: usize = 24;
const MAX_PLAINTEXT_BYTES: u64 = 8 * 1024 * 1024;

/// The account and monotonic vault version authenticated with each ciphertext.
pub struct VaultAddress<'a> {
    pub user_id: &'a str,
    pub version: u64,
}

/// Generates the random 256-bit key to show once as a recovery key.
pub fn new_recovery_key() -> [u8; 32] {
    Key::<XChaCha20Poly1305>::generate().into()
}

/// Returns an opaque, versioned ciphertext for the named account and vault version.
pub fn encrypt_snapshot(
    snapshot: &Value,
    key: &[u8; 32],
    address: VaultAddress<'_>,
) -> Result<String, String> {
    let plaintext = serde_json::to_vec(snapshot)
        .map_err(|error| format!("Unable to encode sync snapshot: {error}"))?;
    if plaintext.len() as u64 > MAX_PLAINTEXT_BYTES {
        return Err("Sync snapshot is too large; remove data before trying again.".to_string());
    }
    let mut compressor = GzEncoder::new(Vec::new(), Compression::default());
    compressor
        .write_all(&plaintext)
        .map_err(|error| format!("Unable to compress sync snapshot: {error}"))?;
    let compressed = compressor
        .finish()
        .map_err(|error| format!("Unable to finish sync compression: {error}"))?;
    let nonce = XNonce::generate();
    let cipher = XChaCha20Poly1305::new(&Key::<XChaCha20Poly1305>::from(*key));
    let aad = associated_data(address.user_id, address.version)?;
    let encrypted = cipher
        .encrypt(
            &nonce,
            Payload {
                msg: &compressed,
                aad: &aad,
            },
        )
        .map_err(|_| "Unable to encrypt sync snapshot.".to_string())?;
    let mut output = nonce.to_vec();
    output.extend(encrypted);
    Ok(format!("{FORMAT_PREFIX}{}", STANDARD.encode(output)))
}

/// Rejects altered data, another account, another version, or oversized plaintext.
pub fn decrypt_snapshot(
    ciphertext: &str,
    key: &[u8; 32],
    address: VaultAddress<'_>,
) -> Result<Value, String> {
    let encoded = ciphertext
        .strip_prefix(FORMAT_PREFIX)
        .ok_or("Unknown sync encryption format. Update Bartleby before syncing.")?;
    let bytes = STANDARD
        .decode(encoded)
        .map_err(|_| "Sync ciphertext is malformed.".to_string())?;
    if bytes.len() <= NONCE_BYTES {
        return Err("Sync ciphertext is truncated.".to_string());
    }
    let (nonce_bytes, encrypted) = bytes.split_at(NONCE_BYTES);
    let cipher = XChaCha20Poly1305::new(&Key::<XChaCha20Poly1305>::from(*key));
    let aad = associated_data(address.user_id, address.version)?;
    let nonce = XNonce::try_from(nonce_bytes)
        .map_err(|_| "Sync ciphertext has an invalid nonce.".to_string())?;
    let compressed = cipher
        .decrypt(
            &nonce,
            Payload {
                msg: encrypted,
                aad: &aad,
            },
        )
        .map_err(|_| "Unable to unlock the cloud copy. Check the recovery key.".to_string())?;
    let mut plaintext = Vec::new();
    GzDecoder::new(compressed.as_slice())
        .take(MAX_PLAINTEXT_BYTES + 1)
        .read_to_end(&mut plaintext)
        .map_err(|_| "Sync snapshot compression is invalid.".to_string())?;
    if plaintext.len() as u64 > MAX_PLAINTEXT_BYTES {
        return Err("Sync snapshot exceeds the size limit.".to_string());
    }
    serde_json::from_slice(&plaintext)
        .map_err(|_| "Sync snapshot contains invalid data.".to_string())
}

fn associated_data(user_id: &str, version: u64) -> Result<[u8; 24], String> {
    let user = Uuid::parse_str(user_id).map_err(|_| "Sync account ID is invalid.".to_string())?;
    let mut aad = [0_u8; 24];
    aad[..16].copy_from_slice(user.as_bytes());
    aad[16..].copy_from_slice(&version.to_be_bytes());
    Ok(aad)
}

//! Compresses the library for its cloud copy; Supabase limits access to the account.
use std::io::{Read, Write};

use base64::{engine::general_purpose::STANDARD, Engine};
use flate2::{read::GzDecoder, write::GzEncoder, Compression};
use serde_json::Value;

const FORMAT_PREFIX: &str = "v2:";
const ENCRYPTED_PREFIX: &str = "v1:";
const MAX_SNAPSHOT_BYTES: u64 = 8 * 1024 * 1024;

pub fn encode_snapshot(snapshot: &Value) -> Result<String, String> {
    let json = serde_json::to_vec(snapshot)
        .map_err(|error| format!("Unable to encode sync snapshot: {error}"))?;
    if json.len() as u64 > MAX_SNAPSHOT_BYTES {
        return Err("Sync snapshot is too large; remove data before trying again.".to_string());
    }
    let mut compressor = GzEncoder::new(Vec::new(), Compression::default());
    compressor
        .write_all(&json)
        .map_err(|error| format!("Unable to compress sync snapshot: {error}"))?;
    let compressed = compressor
        .finish()
        .map_err(|error| format!("Unable to finish sync compression: {error}"))?;
    Ok(format!("{FORMAT_PREFIX}{}", STANDARD.encode(compressed)))
}

/// Rejects unknown formats and damaged or oversized data.
pub fn decode_snapshot(encoded: &str) -> Result<Value, String> {
    if encoded.starts_with(ENCRYPTED_PREFIX) {
        return Err("The cloud copy is from an older test version. Choose Delete Bartleby cloud data, then sign in again.".to_string());
    }
    let body = encoded
        .strip_prefix(FORMAT_PREFIX)
        .ok_or("The cloud copy needs a newer version of Bartleby. Update to sync.")?;
    let compressed = STANDARD
        .decode(body)
        .map_err(|_| "Sync data is malformed.".to_string())?;
    let mut json = Vec::new();
    GzDecoder::new(compressed.as_slice())
        .take(MAX_SNAPSHOT_BYTES + 1)
        .read_to_end(&mut json)
        .map_err(|_| "Sync snapshot compression is invalid.".to_string())?;
    if json.len() as u64 > MAX_SNAPSHOT_BYTES {
        return Err("Sync snapshot exceeds the size limit.".to_string());
    }
    serde_json::from_slice(&json).map_err(|_| "Sync snapshot contains invalid data.".to_string())
}

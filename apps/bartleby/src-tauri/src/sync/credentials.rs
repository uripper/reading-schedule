//! Stores sign-in tokens and the recovery key in the operating system keyring.
use base64::{engine::general_purpose::URL_SAFE_NO_PAD, Engine};
use serde::{Deserialize, Serialize};
use tauri::AppHandle;
use tauri_plugin_keyring_store::KeyringExt;

const SESSION_ACCOUNT: &str = "bartleby.sync.session";
const KEY_PREFIX: &str = "bartleby.sync.key.";
const KEY_BYTES: usize = 32;
const KEYRING_ERROR: &str = "The OS keychain is unavailable, so sync stays off.";

/// Shared 256-bit key for an account's encrypted vault.
pub type RecoveryKey = [u8; KEY_BYTES];

/// Auth tokens never cross the Tauri command boundary into the web view.
#[derive(Clone, Deserialize, Serialize)]
pub struct StoredSession {
    pub user_id: String,
    pub email: String,
    pub access_token: String,
    pub refresh_token: String,
}

/// Encodes a recovery key for one-time display or entry.
pub fn recovery_key_text(key: &RecoveryKey) -> String {
    URL_SAFE_NO_PAD.encode(key)
}

/// Parses a copied recovery key without accepting a short or malformed key.
pub fn parse_recovery_key(text: &str) -> Result<RecoveryKey, String> {
    let bytes = URL_SAFE_NO_PAD
        .decode(text.trim())
        .map_err(|_| "Recovery key is invalid.".to_string())?;
    bytes
        .try_into()
        .map_err(|_| "Recovery key must be 256 bits.".to_string())
}

/// Saves the newest refresh token before another request can use it.
pub fn save_session(app: &AppHandle, session: &StoredSession) -> Result<(), String> {
    let json =
        serde_json::to_string(session).map_err(|_| "Unable to prepare sign-in.".to_string())?;
    app.keyring()
        .store
        .set_password(SESSION_ACCOUNT, &json)
        .map_err(|_| KEYRING_ERROR.to_string())
}

/// Reads the current session without exposing tokens to the frontend.
pub fn load_session(app: &AppHandle) -> Result<Option<StoredSession>, String> {
    let stored = app
        .keyring()
        .store
        .get_password(SESSION_ACCOUNT)
        .map_err(|_| KEYRING_ERROR.to_string())?;
    stored
        .map(|json| {
            serde_json::from_str(&json)
                .map_err(|_| "Saved sign-in is damaged; sign in again.".to_string())
        })
        .transpose()
}

/// Remembers the shared vault key only in the OS keyring.
pub fn save_key(app: &AppHandle, user_id: &str, key: &RecoveryKey) -> Result<(), String> {
    app.keyring()
        .store
        .set_bytes(&key_account(user_id), key)
        .map_err(|_| KEYRING_ERROR.to_string())
}

/// Returns no key until this device has entered or created its recovery key.
pub fn load_key(app: &AppHandle, user_id: &str) -> Result<Option<RecoveryKey>, String> {
    let stored = app
        .keyring()
        .store
        .get_bytes(&key_account(user_id))
        .map_err(|_| KEYRING_ERROR.to_string())?;
    stored
        .map(|bytes| {
            bytes
                .try_into()
                .map_err(|_| "Saved recovery key is damaged.".to_string())
        })
        .transpose()
}

/// Removes local sync credentials while leaving the reading library intact.
pub fn clear(app: &AppHandle, user_id: &str) -> Result<(), String> {
    app.keyring()
        .store
        .delete(SESSION_ACCOUNT)
        .map_err(|_| KEYRING_ERROR.to_string())?;
    app.keyring()
        .store
        .delete(&key_account(user_id))
        .map_err(|_| KEYRING_ERROR.to_string())
}

fn key_account(user_id: &str) -> String {
    format!("{KEY_PREFIX}{user_id}")
}

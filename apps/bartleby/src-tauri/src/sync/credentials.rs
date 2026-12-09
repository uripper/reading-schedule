//! Stores sign-in tokens in the operating system keyring.
use serde::{Deserialize, Serialize};
use tauri::AppHandle;
use tauri_plugin_keyring_store::KeyringExt;

use super::auth_flow::AuthAttempt;

const SESSION_ACCOUNT: &str = "bartleby.sync.session";
const AUTH_ATTEMPT_ACCOUNT: &str = "bartleby.sync.auth_attempt";
const KEYRING_ERROR: &str = "Bartleby couldn't use this device's secure password storage, so sync is off. Your library is still saved on this device.";

/// Auth tokens never cross the Tauri command boundary into the web view.
#[derive(Clone, Deserialize, Serialize)]
pub struct StoredSession {
    pub user_id: String,
    pub email: String,
    pub refresh_token: String,
}

/// The access token is too long for Windows credential storage, so it stays in memory.
pub struct Session {
    pub account: StoredSession,
    pub access_token: String,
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

/// Keeps the PKCE verifier outside the web view while the browser is open.
pub fn save_auth_attempt(app: &AppHandle, attempt: &AuthAttempt) -> Result<(), String> {
    let json =
        serde_json::to_string(attempt).map_err(|_| "Unable to prepare sign-in.".to_string())?;
    app.keyring()
        .store
        .set_password(AUTH_ATTEMPT_ACCOUNT, &json)
        .map_err(|_| KEYRING_ERROR.to_string())
}

pub fn load_auth_attempt(app: &AppHandle) -> Result<AuthAttempt, String> {
    let stored = app
        .keyring()
        .store
        .get_password(AUTH_ATTEMPT_ACCOUNT)
        .map_err(|_| KEYRING_ERROR.to_string())?
        .ok_or("Start sign-in in Bartleby before opening its link.")?;
    serde_json::from_str(&stored)
        .map_err(|_| "Saved sign-in attempt is damaged. Start again.".to_string())
}

pub fn clear_auth_attempt(app: &AppHandle) -> Result<(), String> {
    app.keyring()
        .store
        .delete(AUTH_ATTEMPT_ACCOUNT)
        .map_err(|_| KEYRING_ERROR.to_string())
}

/// Removes local sync credentials while leaving the reading library intact.
pub fn clear(app: &AppHandle) -> Result<(), String> {
    app.keyring()
        .store
        .delete(SESSION_ACCOUNT)
        .map_err(|_| KEYRING_ERROR.to_string())
}

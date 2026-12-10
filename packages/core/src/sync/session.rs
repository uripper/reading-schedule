//! Sign-in values every host keeps in its own secure storage.
use serde::{Deserialize, Serialize};

/// Auth tokens never cross the host boundary into the web view.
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

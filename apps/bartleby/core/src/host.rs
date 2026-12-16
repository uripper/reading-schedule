//! What a host provides to the shared rules: where the library and the sync base are
//! kept, and where sign-in secrets live.
//!
//! The traits are synchronous on purpose. The desktop app reads and writes its data
//! directory and keyring directly; the web app keeps an in-memory copy and makes it
//! durable between commands. Only the sync engine's HTTP calls are asynchronous.
//!
//! A host whose commands can run at the same time is responsible for making a load
//! followed by a save one step, for example by holding its own lock around the call.
#[cfg(any(test, feature = "wasm"))]
pub mod memory;

use serde_json::Value;

use crate::sync::auth_flow::{AuthAttempt, SignInCallback};
use crate::sync::base::SyncBase;
use crate::sync::session::StoredSession;

/// The saved library and the last sync base.
pub trait LibraryStore {
    /// The saved application state, or `Value::Null` when nothing is saved yet.
    fn load_state(&self) -> Result<Value, String>;
    /// Returns the saved state, as `state_store::save_state_to_directory` does today.
    fn save_state(&self, state: &Value) -> Result<Value, String>;
    /// Keeps the local library before downloaded changes replace it.
    fn keep_before_sync(&self, state: &Value) -> Result<(), String>;
    fn load_sync_base(&self) -> Result<Option<SyncBase>, String>;
    fn save_sync_base(&self, base: &SyncBase) -> Result<(), String>;
    fn remove_sync_base(&self) -> Result<(), String>;
}

/// Sign-in secrets, kept out of the renderer.
pub trait CredentialStore {
    fn load_session(&self) -> Result<Option<StoredSession>, String>;
    fn save_session(&self, session: &StoredSession) -> Result<(), String>;
    /// `None` when this host never started a sign-in, or already finished it.
    fn load_auth_attempt(&self) -> Result<Option<AuthAttempt>, String>;
    fn save_auth_attempt(&self, attempt: &AuthAttempt) -> Result<(), String>;
    fn clear_auth_attempt(&self) -> Result<(), String>;
    /// Signs out: removes the saved session.
    fn clear(&self) -> Result<(), String>;
}

pub trait Host: LibraryStore + CredentialStore {
    /// Where this host receives sign-in links.
    fn sign_in_callback(&self) -> SignInCallback;
}

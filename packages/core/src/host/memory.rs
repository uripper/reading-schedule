//! A host that keeps everything in memory: the web app's working copy, and the fake
//! host for tests.
use std::cell::RefCell;

use serde_json::{json, Value};

use super::{CredentialStore, Host, LibraryStore};
use crate::sync::auth_flow::{AuthAttempt, SignInCallback};
use crate::sync::base::SyncBase;
use crate::sync::session::StoredSession;

pub struct MemoryHost {
    state: RefCell<Value>,
    before_sync: RefCell<Option<Value>>,
    sync_base: RefCell<Option<SyncBase>>,
    session: RefCell<Option<StoredSession>>,
    auth_attempt: RefCell<Option<AuthAttempt>>,
    sign_in_callback: SignInCallback,
}

impl MemoryHost {
    pub fn new(sign_in_callback: SignInCallback) -> Self {
        Self {
            state: RefCell::new(Value::Null),
            before_sync: RefCell::new(None),
            sync_base: RefCell::new(None),
            session: RefCell::new(None),
            auth_attempt: RefCell::new(None),
            sign_in_callback,
        }
    }

    pub fn before_sync(&self) -> Option<Value> {
        self.before_sync.borrow().clone()
    }
}

/// An empty web host.
impl Default for MemoryHost {
    fn default() -> Self {
        Self::new(SignInCallback::WEB)
    }
}

impl LibraryStore for MemoryHost {
    fn load_state(&self) -> Result<Value, String> {
        Ok(self.state.borrow().clone())
    }

    fn save_state(&self, state: &Value) -> Result<Value, String> {
        *self.state.borrow_mut() = state.clone();
        Ok(json!({ "ok": true }))
    }

    fn keep_before_sync(&self, state: &Value) -> Result<(), String> {
        *self.before_sync.borrow_mut() = Some(state.clone());
        Ok(())
    }

    fn load_sync_base(&self) -> Result<Option<SyncBase>, String> {
        Ok(self.sync_base.borrow().clone())
    }

    fn save_sync_base(&self, base: &SyncBase) -> Result<(), String> {
        *self.sync_base.borrow_mut() = Some(base.clone());
        Ok(())
    }

    fn remove_sync_base(&self) -> Result<(), String> {
        *self.sync_base.borrow_mut() = None;
        Ok(())
    }
}

impl CredentialStore for MemoryHost {
    fn load_session(&self) -> Result<Option<StoredSession>, String> {
        Ok(self.session.borrow().clone())
    }

    fn save_session(&self, session: &StoredSession) -> Result<(), String> {
        *self.session.borrow_mut() = Some(session.clone());
        Ok(())
    }

    fn load_auth_attempt(&self) -> Result<Option<AuthAttempt>, String> {
        Ok(self.auth_attempt.borrow().clone())
    }

    fn save_auth_attempt(&self, attempt: &AuthAttempt) -> Result<(), String> {
        *self.auth_attempt.borrow_mut() = Some(attempt.clone());
        Ok(())
    }

    fn clear_auth_attempt(&self) -> Result<(), String> {
        *self.auth_attempt.borrow_mut() = None;
        Ok(())
    }

    fn clear(&self) -> Result<(), String> {
        *self.session.borrow_mut() = None;
        Ok(())
    }
}

impl Host for MemoryHost {
    fn sign_in_callback(&self) -> SignInCallback {
        self.sign_in_callback.clone()
    }
}

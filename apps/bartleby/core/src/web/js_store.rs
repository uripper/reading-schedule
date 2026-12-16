//! The browser host: library, sync base, and sign-in secrets kept in the page's
//! JavaScript store.
//!
//! The web worker installs `globalThis.bartlebyWebStore` before initializing this module,
//! with `get(key)`, `put(key, value)`, and `remove(key)` over text values. The store is
//! synchronous and keeps its own durable copy; this host only maps each saved item to a
//! key.
use serde::de::DeserializeOwned;
use serde::Serialize;
use serde_json::{json, Value};
use wasm_bindgen::prelude::*;

use crate::host::{CredentialStore, Host, LibraryStore};
use crate::sync::auth_flow::{AuthAttempt, SignInCallback};
use crate::sync::base::SyncBase;
use crate::sync::session::StoredSession;

const STATE_KEY: &str = "state";
const SYNC_BASE_KEY: &str = "sync_base";
const SESSION_KEY: &str = "session";
const AUTH_ATTEMPT_KEY: &str = "auth_attempt";
const BEFORE_SYNC_KEY: &str = "before_sync";

#[wasm_bindgen(js_namespace = bartlebyWebStore)]
extern "C" {
    #[wasm_bindgen(js_name = get)]
    fn store_get(key: &str) -> Option<String>;
    #[wasm_bindgen(js_name = put)]
    fn store_put(key: &str, value: &str);
    #[wasm_bindgen(js_name = remove)]
    fn store_delete(key: &str);
    #[wasm_bindgen(js_name = origin)]
    fn store_origin() -> String;
}

pub struct JsStoreHost;

fn read<T: DeserializeOwned>(key: &str) -> Result<Option<T>, String> {
    store_get(key)
        .map(|text| {
            serde_json::from_str(&text)
                .map_err(|error| format!("Saved {key} could not be read: {error}"))
        })
        .transpose()
}

fn write(key: &str, value: &impl Serialize) -> Result<(), String> {
    let text = serde_json::to_string(value)
        .map_err(|error| format!("Unable to encode {key} for saving: {error}"))?;
    store_put(key, &text);
    Ok(())
}

impl LibraryStore for JsStoreHost {
    fn load_state(&self) -> Result<Value, String> {
        Ok(read(STATE_KEY)?.unwrap_or(Value::Null))
    }

    fn save_state(&self, state: &Value) -> Result<Value, String> {
        write(STATE_KEY, state)?;
        Ok(json!({ "ok": true }))
    }

    fn keep_before_sync(&self, state: &Value) -> Result<(), String> {
        write(BEFORE_SYNC_KEY, state)
    }

    fn load_sync_base(&self) -> Result<Option<SyncBase>, String> {
        read(SYNC_BASE_KEY)
    }

    fn save_sync_base(&self, base: &SyncBase) -> Result<(), String> {
        write(SYNC_BASE_KEY, base)
    }

    fn remove_sync_base(&self) -> Result<(), String> {
        store_delete(SYNC_BASE_KEY);
        Ok(())
    }
}

impl CredentialStore for JsStoreHost {
    fn load_session(&self) -> Result<Option<StoredSession>, String> {
        read(SESSION_KEY)
    }

    fn save_session(&self, session: &StoredSession) -> Result<(), String> {
        write(SESSION_KEY, session)
    }

    fn load_auth_attempt(&self) -> Result<Option<AuthAttempt>, String> {
        read(AUTH_ATTEMPT_KEY)
    }

    fn save_auth_attempt(&self, attempt: &AuthAttempt) -> Result<(), String> {
        write(AUTH_ATTEMPT_KEY, attempt)
    }

    fn clear_auth_attempt(&self) -> Result<(), String> {
        store_delete(AUTH_ATTEMPT_KEY);
        Ok(())
    }

    fn clear(&self) -> Result<(), String> {
        store_delete(SESSION_KEY);
        Ok(())
    }
}

impl Host for JsStoreHost {
    fn sign_in_callback(&self) -> SignInCallback {
        SignInCallback::web(&store_origin()).expect("worker origin is a valid URL")
    }
}

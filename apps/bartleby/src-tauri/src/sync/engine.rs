//! Coordinates account sign-in and one sync without exposing tokens to the web view.
use std::sync::{
    atomic::{AtomicBool, Ordering},
    Mutex,
};

use serde::Serialize;
use serde_json::Value;
use tauri::AppHandle;

use crate::{app_paths, state_store};
use bartleby_core::workspace_model;

use bartleby_core::sync::auth::SupabaseClient;
use bartleby_core::sync::auth_flow::{callback_code, AuthAttempt, SignInCallback};
use bartleby_core::sync::base::SyncBase;
use bartleby_core::sync::initial::{choose_initial, has_own_reading, FirstSyncChoice};
use bartleby_core::sync::merge::merge_states;
use bartleby_core::sync::portable::{cloud_state, restore_local_fields};
use bartleby_core::sync::snapshot::{decode_snapshot, encode_snapshot};
use bartleby_core::sync::vault::{VaultRow, VaultWrite};

use super::base::{load_base, save_base};
use super::credentials::{self, Session, StoredSession};

static SYNC_RUNNING: AtomicBool = AtomicBool::new(false);
static WAITING: Mutex<Option<WaitingChanges>> = Mutex::new(None);

/// Downloaded changes held until the screen has saved its own edits.
struct WaitingChanges {
    original: Value,
    merged: Value,
    base: SyncBase,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AccountStatus {
    pub configured: bool,
    pub email: Option<String>,
}

struct Running;
struct ResolveContext<'a> {
    local: &'a Value,
    base: Option<&'a SyncBase>,
    vault: Option<&'a VaultRow>,
    choice: Option<FirstSyncChoice>,
}

struct Resolved {
    merged: Value,
    expected_version: u64,
    remote: Option<Value>,
}
impl Running {
    fn acquire() -> Result<Self, String> {
        SYNC_RUNNING
            .compare_exchange(false, true, Ordering::AcqRel, Ordering::Acquire)
            .map_err(|_| "Sync is already running.".to_string())?;
        Ok(Self)
    }
}
impl Drop for Running {
    fn drop(&mut self) {
        SYNC_RUNNING.store(false, Ordering::Release);
    }
}

pub fn check_base_account(base: Option<&SyncBase>, user_id: &str) -> Result<(), String> {
    if base.is_some_and(|base| base.user_id != user_id) {
        return Err("This device's previous sync belongs to another account. Sign back into that account or remove its local sync history.".to_string());
    }
    Ok(())
}

pub fn status(app: &AppHandle) -> Result<AccountStatus, String> {
    let session = credentials::load_session(app)?;
    Ok(AccountStatus {
        configured: SupabaseClient::configured().is_ok(),
        email: session.map(|session| session.email),
    })
}

pub async fn request_email_link(app: &AppHandle, email: &str) -> Result<(), String> {
    let client = SupabaseClient::configured()?;
    let attempt = AuthAttempt::new();
    credentials::save_auth_attempt(app, &attempt)?;
    if let Err(error) = client
        .request_email_link(email, &attempt, SignInCallback::DESKTOP)
        .await
    {
        credentials::clear_auth_attempt(app)?;
        return Err(error);
    }
    Ok(())
}

pub fn start_google_sign_in(app: &AppHandle) -> Result<String, String> {
    let client = SupabaseClient::configured()?;
    let attempt = AuthAttempt::new();
    credentials::save_auth_attempt(app, &attempt)?;
    Ok(client.google_authorize_url(&attempt, SignInCallback::DESKTOP))
}

pub async fn complete_sign_in(app: &AppHandle, url: &str) -> Result<(), String> {
    let attempt = credentials::load_auth_attempt(app)?;
    let code = callback_code(url, &attempt, SignInCallback::DESKTOP)?;
    let client = SupabaseClient::configured()?;
    let session = client.exchange_code(&code, &attempt).await?;
    credentials::save_session(app, &session.account)?;
    credentials::clear_auth_attempt(app)
}

pub fn sign_out(app: &AppHandle) -> Result<(), String> {
    set_waiting(None)?;
    credentials::clear(app)?;
    super::base::remove_base(&app_paths::canonical_data_directory(app)?)
}

pub async fn delete_cloud_data(app: &AppHandle) -> Result<(), String> {
    let _running = Running::acquire()?;
    let client = SupabaseClient::configured()?;
    let session = refreshed_session(app, &client).await?;
    client.delete_vault(&session).await?;
    set_waiting(None)?;
    let directory = app_paths::canonical_data_directory(app)?;
    super::base::remove_base(&directory)?;
    credentials::clear(app)
}

/// Returns whether changes from another device are waiting to be applied.
pub async fn sync_now(app: &AppHandle, choice: Option<FirstSyncChoice>) -> Result<bool, String> {
    let _running = Running::acquire()?;
    set_waiting(None)?;
    let client = SupabaseClient::configured()?;
    let session = refreshed_session(app, &client).await?;
    let directory = app_paths::canonical_data_directory(app)?;
    let local = state_store::with_state_write_lock(|| {
        Ok(state_store::load_state_value_from_directory(&directory))
    })?;
    let base = load_base(&directory)?;
    check_base_account(base.as_ref(), &session.account.user_id)?;
    let vault = client.fetch_vault(&session).await?;
    let resolved = resolve(ResolveContext {
        local: &local,
        base: base.as_ref(),
        vault: vault.as_ref(),
        choice,
    })?;
    let Resolved {
        merged,
        expected_version,
        remote,
    } = resolved;
    let portable = cloud_state(&merged);
    let version = if remote.as_ref() == Some(&portable) {
        expected_version
    } else {
        let snapshot = encode_snapshot(&portable)?;
        client
            .write_vault(
                &session,
                VaultWrite {
                    expected_version,
                    snapshot: &snapshot,
                },
            )
            .await?
    };
    let base = SyncBase {
        user_id: session.account.user_id,
        version,
        state: portable,
    };
    let latest = state_store::with_state_write_lock(|| {
        Ok(state_store::load_state_value_from_directory(&directory))
    })?;
    if local_update(&local, &latest, &merged)?.is_none() {
        save_base(&directory, &base)?;
        return Ok(false);
    }
    set_waiting(Some(WaitingChanges {
        original: local,
        merged,
        base,
    }))?;
    Ok(true)
}

/// Saves downloaded changes; until this runs, the next sync simply repeats them.
pub fn apply_changes(app: &AppHandle) -> Result<(), String> {
    let _running = Running::acquire()?;
    let Some(waiting) = set_waiting(None)? else {
        return Ok(());
    };
    let directory = app_paths::canonical_data_directory(app)?;
    state_store::with_state_write_lock(|| {
        save_merged_locked(&directory, &waiting.original, &waiting.merged)
    })?;
    save_base(&directory, &waiting.base)
}

fn set_waiting(next: Option<WaitingChanges>) -> Result<Option<WaitingChanges>, String> {
    let mut waiting = WAITING
        .lock()
        .map_err(|_| "Sync stopped unexpectedly. Restart Bartleby.".to_string())?;
    Ok(std::mem::replace(&mut *waiting, next))
}

fn resolve(context: ResolveContext<'_>) -> Result<Resolved, String> {
    let Some(vault) = context.vault else {
        return resolve_empty_vault(context.local, context.base);
    };
    if context
        .base
        .is_some_and(|base| vault.version < base.version)
    {
        return Err("The cloud copy is older than this device's last sync. Sync stopped to protect your data.".to_string());
    }
    let remote = decode(vault)?;
    if context.local.is_null() {
        return Ok(Resolved {
            merged: remote.clone(),
            expected_version: vault.version,
            remote: Some(remote),
        });
    }
    valid_local(context.local)?;
    let mut merged = if let Some(base) = context.base {
        merge_states(&base.state, context.local, &remote)?
    } else {
        choose_initial(context.local, &remote, context.choice)?
    };
    restore_local_fields(&mut merged, context.local);
    Ok(Resolved {
        merged: workspace_model::validate_app_state(&merged)?,
        expected_version: vault.version,
        remote: Some(remote),
    })
}

fn resolve_empty_vault(local: &Value, base: Option<&SyncBase>) -> Result<Resolved, String> {
    valid_local(local)?;
    if base.is_some() {
        return Err("The cloud copy was removed after this device synced. Sign out and sign in again before creating a new copy.".to_string());
    }
    Ok(Resolved {
        merged: local.clone(),
        expected_version: 0,
        remote: None,
    })
}

fn decode(vault: &VaultRow) -> Result<Value, String> {
    workspace_model::validate_app_state(&decode_snapshot(&vault.snapshot)?)
}

fn valid_local(state: &Value) -> Result<Value, String> {
    if state.is_null() {
        return Err("Create a reading library before syncing.".to_string());
    }
    workspace_model::ensure_app_state(state)
}

async fn refreshed_session(app: &AppHandle, client: &SupabaseClient) -> Result<Session, String> {
    let account = required_session(app)?;
    let refreshed = client.refresh(&account).await?;
    credentials::save_session(app, &refreshed.account)?;
    Ok(refreshed)
}

fn required_session(app: &AppHandle) -> Result<StoredSession, String> {
    credentials::load_session(app)?.ok_or("Sign in before syncing.".to_string())
}

fn save_merged_locked(
    directory: &std::path::Path,
    original: &Value,
    merged: &Value,
) -> Result<(), String> {
    let latest = state_store::load_state_value_from_directory(directory);
    let Some(next) = local_update(original, &latest, merged)? else {
        return Ok(());
    };
    if !latest.is_null() {
        backup_local(directory, &latest)?;
    }
    state_store::persist_state_to_directory(directory, &next).map(|_| ())
}

/// The library to save on this device, or none when it already matches.
fn local_update(original: &Value, latest: &Value, merged: &Value) -> Result<Option<Value>, String> {
    if latest.is_null() {
        return Ok(Some(merged.clone()));
    }
    let latest = valid_local(latest)?;
    let mut next = if has_own_reading(&latest)? {
        reconcile_latest(original, &latest, merged)?
    } else {
        merged.clone()
    };
    restore_local_fields(&mut next, &latest);
    Ok((next != latest).then_some(next))
}

fn reconcile_latest(original: &Value, latest: &Value, merged: &Value) -> Result<Value, String> {
    if latest == original {
        return Ok(merged.clone());
    }
    merge_states(original, latest, merged)
}

fn backup_local(directory: &std::path::Path, state: &Value) -> Result<(), String> {
    let bytes = serde_json::to_vec(state)
        .map_err(|_| "Unable to back up this device's library.".to_string())?;
    let path = directory.join("bartleby_before_sync.json");
    let temporary = directory.join(format!("bartleby_before_sync.{}.tmp", uuid::Uuid::new_v4()));
    super::base::write_temporary(&temporary, &bytes)?;
    std::fs::rename(temporary, path)
        .map_err(|_| "Unable to back up this device's library.".to_string())
}

#[cfg(test)]
mod tests {
    use super::{local_update, resolve, ResolveContext};
    use bartleby_core::sync::{snapshot::encode_snapshot, vault::VaultRow};
    use bartleby_core::workspace_model;
    use serde_json::{json, Value};

    #[test]
    fn fresh_device_accepts_an_existing_cloud_library() {
        let snapshot = workspace_model::migrate_to_app_state(
            &json!({"state_version":1,"books":[],"sessions":[],"settings":{}}),
        )
        .unwrap();
        let vault = VaultRow {
            version: 1,
            snapshot: encode_snapshot(&snapshot).unwrap(),
        };
        let result = resolve(ResolveContext {
            local: &Value::Null,
            base: None,
            vault: Some(&vault),
            choice: None,
        })
        .unwrap();
        assert_eq!(result.merged, snapshot);
    }

    fn library(books: Value) -> Value {
        json!({
            "state_version": 2,
            "active_workspace_id": "home",
            "app_preferences": {},
            "feature_flags": {},
            "workspaces": [{
                "id": "home", "name": "Home", "archived": false,
                "created_at": "2026-01-01T00:00:00Z", "revision": 1,
                "snapshot": {"books": books, "settings": {}, "sessions": [],
                    "schedule_completions": {}, "blocked_day_books": {}, "last_result": null}
            }]
        })
    }

    fn book_ids(state: &Value) -> Vec<&str> {
        state["workspaces"][0]["snapshot"]["books"]
            .as_array()
            .unwrap()
            .iter()
            .map(|book| book["book_id"].as_str().unwrap())
            .collect()
    }

    #[test]
    fn resaved_examples_do_not_return_after_taking_the_cloud_library() {
        let examples = bartleby_planner::sample_payload().unwrap()["books"].clone();
        let original = library(examples);
        let mut latest = original.clone();
        latest["workspaces"][0]["snapshot"]["books"][0]["shelf"] = json!("");
        let cloud = library(json!([{"book_id": "cloud", "title": "Cloud book"}]));
        let saved = local_update(&original, &latest, &cloud).unwrap().unwrap();
        assert_eq!(book_ids(&saved), ["cloud"]);
    }
}

//! Coordinates account sign-in and one encrypted sync without exposing tokens to the web view.
use std::sync::atomic::{AtomicBool, Ordering};

use serde::Serialize;
use serde_json::Value;
use tauri::AppHandle;

use crate::{app_paths, state_store, workspace_model};

use super::auth::SupabaseClient;
use super::base::{load_base, save_base, SyncBase};
use super::credentials::{self, StoredSession};
use super::crypto::{self, VaultAddress};
use super::initial::{choose_initial, FirstSyncChoice};
use super::merge::merge_states;
use super::portable::{cloud_state, restore_local_fields};
use super::vault::{VaultRow, VaultWrite};

static SYNC_RUNNING: AtomicBool = AtomicBool::new(false);

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AccountStatus {
    pub configured: bool,
    pub email: Option<String>,
    pub has_recovery_key: bool,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SignInResult {
    pub email: String,
    pub recovery_key: Option<String>,
    pub needs_recovery_key: bool,
}

struct Running;
struct ResolveContext<'a> {
    local: &'a Value,
    base: Option<&'a SyncBase>,
    vault: Option<&'a VaultRow>,
    key: &'a [u8; 32],
    user_id: &'a str,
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
    let has_recovery_key = session
        .as_ref()
        .map(|session| credentials::load_key(app, &session.user_id))
        .transpose()?
        .flatten()
        .is_some();
    Ok(AccountStatus {
        configured: SupabaseClient::configured().is_ok(),
        email: session.map(|session| session.email),
        has_recovery_key,
    })
}

pub async fn request_code(email: &str) -> Result<(), String> {
    SupabaseClient::configured()?.request_code(email).await
}

pub async fn verify_code(app: &AppHandle, email: &str, code: &str) -> Result<SignInResult, String> {
    let client = SupabaseClient::configured()?;
    let session = client.verify_code(email, code).await?;
    let vault = client.fetch_vault(&session).await?;
    let existing_key = credentials::load_key(app, &session.user_id)?;
    let recovery_key = if vault.is_none() && existing_key.is_none() {
        let key = crypto::new_recovery_key();
        credentials::save_key(app, &session.user_id, &key)?;
        Some(credentials::recovery_key_text(&key))
    } else {
        None
    };
    credentials::save_session(app, &session)?;
    Ok(SignInResult {
        email: session.email,
        recovery_key,
        needs_recovery_key: vault.is_some() && existing_key.is_none(),
    })
}

pub async fn enter_recovery_key(app: &AppHandle, text: &str) -> Result<(), String> {
    let session = required_session(app)?;
    let key = credentials::parse_recovery_key(text)?;
    let client = SupabaseClient::configured()?;
    let vault = client
        .fetch_vault(&session)
        .await?
        .ok_or("There is no encrypted cloud copy for this account.")?;
    decrypt(&vault, &key, &session.user_id)?;
    credentials::save_key(app, &session.user_id, &key)
}

pub fn sign_out(app: &AppHandle) -> Result<(), String> {
    let session = required_session(app)?;
    credentials::clear(app, &session.user_id)?;
    super::base::remove_base(&app_paths::canonical_data_directory(app)?)
}

pub async fn delete_cloud_data(app: &AppHandle) -> Result<(), String> {
    let _running = Running::acquire()?;
    let client = SupabaseClient::configured()?;
    let session = refreshed_session(app, &client).await?;
    client.delete_vault(&session).await?;
    let directory = app_paths::canonical_data_directory(app)?;
    super::base::remove_base(&directory)?;
    credentials::clear(app, &session.user_id)
}

pub async fn sync_now(app: &AppHandle, choice: Option<FirstSyncChoice>) -> Result<bool, String> {
    let _running = Running::acquire()?;
    let client = SupabaseClient::configured()?;
    let session = refreshed_session(app, &client).await?;
    let key = credentials::load_key(app, &session.user_id)?
        .ok_or("Enter the recovery key before syncing this device.")?;
    let directory = app_paths::canonical_data_directory(app)?;
    let local = state_store::with_state_write_lock(|| {
        Ok(state_store::load_state_value_from_directory(&directory))
    })?;
    let base = load_base(&directory)?;
    check_base_account(base.as_ref(), &session.user_id)?;
    let vault = client.fetch_vault(&session).await?;
    let resolved = resolve(ResolveContext {
        local: &local,
        base: base.as_ref(),
        vault: vault.as_ref(),
        key: &key,
        user_id: &session.user_id,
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
        let next = expected_version
            .checked_add(1)
            .ok_or("Vault version is exhausted.")?;
        let ciphertext = crypto::encrypt_snapshot(
            &portable,
            &key,
            VaultAddress {
                user_id: &session.user_id,
                version: next,
            },
        )?;
        client
            .write_vault(
                &session,
                VaultWrite {
                    expected_version,
                    ciphertext: &ciphertext,
                },
            )
            .await?
    };
    let changed = save_merged(&directory, &local, &merged)?;
    save_base(
        &directory,
        &SyncBase {
            user_id: session.user_id,
            version,
            state: portable,
        },
    )?;
    Ok(changed)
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
    let remote = decrypt(vault, context.key, context.user_id)?;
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

fn decrypt(vault: &VaultRow, key: &[u8; 32], user_id: &str) -> Result<Value, String> {
    let remote = crypto::decrypt_snapshot(
        &vault.ciphertext,
        key,
        VaultAddress {
            user_id,
            version: vault.version,
        },
    )?;
    workspace_model::validate_app_state(&remote)
}

fn valid_local(state: &Value) -> Result<Value, String> {
    if state.is_null() {
        return Err("Create a reading library before syncing.".to_string());
    }
    workspace_model::ensure_app_state(state)
}

async fn refreshed_session(
    app: &AppHandle,
    client: &SupabaseClient,
) -> Result<StoredSession, String> {
    let session = required_session(app)?;
    let refreshed = client.refresh(&session).await?;
    credentials::save_session(app, &refreshed)?;
    Ok(refreshed)
}

fn required_session(app: &AppHandle) -> Result<StoredSession, String> {
    credentials::load_session(app)?.ok_or("Sign in before syncing.".to_string())
}

fn save_merged(
    directory: &std::path::Path,
    original: &Value,
    merged: &Value,
) -> Result<bool, String> {
    state_store::with_state_write_lock(|| save_merged_locked(directory, original, merged))
}

fn save_merged_locked(
    directory: &std::path::Path,
    original: &Value,
    merged: &Value,
) -> Result<bool, String> {
    let latest = state_store::load_state_value_from_directory(directory);
    if latest.is_null() {
        state_store::persist_state_to_directory(directory, merged)?;
        return Ok(true);
    }
    let latest = valid_local(&latest)?;
    let mut next = reconcile_latest(original, &latest, merged)?;
    restore_local_fields(&mut next, &latest);
    if next == latest {
        return Ok(false);
    }
    backup_local(directory, &latest)?;
    state_store::persist_state_to_directory(directory, &next)?;
    Ok(true)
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
    use super::{resolve, ResolveContext};
    use crate::{
        sync::{
            crypto::{encrypt_snapshot, VaultAddress},
            vault::VaultRow,
        },
        workspace_model,
    };
    use serde_json::{json, Value};

    #[test]
    fn fresh_device_accepts_an_existing_encrypted_cloud_library() {
        let user_id = "77ed55db-16d2-4ec2-a9b1-2d5b8f83a5fd";
        let key = [5_u8; 32];
        let snapshot = workspace_model::migrate_to_app_state(
            &json!({"state_version":1,"books":[],"sessions":[],"settings":{}}),
        )
        .unwrap();
        let vault = VaultRow {
            version: 1,
            ciphertext: encrypt_snapshot(
                &snapshot,
                &key,
                VaultAddress {
                    user_id,
                    version: 1,
                },
            )
            .unwrap(),
        };
        let result = resolve(ResolveContext {
            local: &Value::Null,
            base: None,
            vault: Some(&vault),
            key: &key,
            user_id,
            choice: None,
        })
        .unwrap();
        assert_eq!(result.merged, snapshot);
    }
}

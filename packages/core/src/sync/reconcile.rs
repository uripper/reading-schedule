//! Decides what one sync saves: the merged library for the cloud, and what changes on
//! this device once the cloud copy is accepted.
use serde_json::Value;

use super::base::SyncBase;
use super::initial::{choose_initial, has_own_reading, FirstSyncChoice};
use super::merge::merge_states;
use super::portable::restore_local_fields;
use super::snapshot::decode_snapshot;
use super::vault::VaultRow;
use crate::workspace_model;

pub struct ResolveContext<'a> {
    pub local: &'a Value,
    pub base: Option<&'a SyncBase>,
    pub vault: Option<&'a VaultRow>,
    pub choice: Option<FirstSyncChoice>,
}

pub struct Resolved {
    pub merged: Value,
    pub expected_version: u64,
    pub remote: Option<Value>,
}

pub fn check_base_account(base: Option<&SyncBase>, user_id: &str) -> Result<(), String> {
    if base.is_some_and(|base| base.user_id != user_id) {
        return Err("This device's previous sync belongs to another account. Sign back into that account or remove its local sync history.".to_string());
    }
    Ok(())
}

pub fn resolve(context: ResolveContext<'_>) -> Result<Resolved, String> {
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

/// The library to save on this device, or none when it already matches.
pub fn local_update(
    original: &Value,
    latest: &Value,
    merged: &Value,
) -> Result<Option<Value>, String> {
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

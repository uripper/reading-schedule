//! Requires a deliberate choice when first connecting two populated libraries.
use serde::Deserialize;
use serde_json::Value;

use crate::workspace_model;

/// Resolution for a first sync when both the local and cloud libraries have books.
#[derive(Clone, Copy, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum FirstSyncChoice {
    KeepLocal,
    UseCloud,
}

pub const FIRST_SYNC_CONFLICT: &str = "FIRST_SYNC_CONFLICT";

/// Selects a first-sync snapshot only after the user has resolved a conflict.
pub fn choose_initial(
    local: &Value,
    remote: &Value,
    choice: Option<FirstSyncChoice>,
) -> Result<Value, String> {
    if !has_own_reading(local)? {
        return Ok(remote.clone());
    }
    if !has_own_reading(remote)? {
        return Ok(local.clone());
    }
    match choice {
        Some(FirstSyncChoice::KeepLocal) => Ok(local.clone()),
        Some(FirstSyncChoice::UseCloud) => Ok(remote.clone()),
        None => Err(format!("{FIRST_SYNC_CONFLICT}: Both this device and the cloud contain books. Choose which library to keep before syncing.")),
    }
}

/// True once any workspace holds a book, a reading session, or a completed day.
pub fn has_own_reading(state: &Value) -> Result<bool, String> {
    Ok(workspace_model::snapshots(state).into_iter().any(is_used))
}

fn is_used(snapshot: &Value) -> bool {
    ["books", "sessions"].iter().any(|list| {
        snapshot[list]
            .as_array()
            .is_some_and(|items| !items.is_empty())
    }) || snapshot["schedule_completions"]
        .as_object()
        .is_some_and(|completions| !completions.is_empty())
}

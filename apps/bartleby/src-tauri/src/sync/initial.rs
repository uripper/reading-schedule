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
    if !has_books(local) {
        return Ok(remote.clone());
    }
    match choice {
        Some(FirstSyncChoice::KeepLocal) => Ok(local.clone()),
        Some(FirstSyncChoice::UseCloud) => Ok(remote.clone()),
        None => Err(format!("{FIRST_SYNC_CONFLICT}: Both this device and the cloud contain books. Choose which library to keep before syncing.")),
    }
}

fn has_books(state: &Value) -> bool {
    workspace_model::snapshots(state)
        .into_iter()
        .filter_map(|snapshot| snapshot.get("books").and_then(Value::as_array))
        .any(|books| !books.is_empty())
}

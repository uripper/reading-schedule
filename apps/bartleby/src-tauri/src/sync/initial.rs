//! Requires a deliberate choice when first connecting two populated libraries.
use serde::Deserialize;
use serde_json::Value;

use bartleby_core::workspace_model;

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

/// True once the library holds more than the untouched books Bartleby starts with.
pub fn has_own_reading(state: &Value) -> Result<bool, String> {
    let examples = bartleby_planner::sample_payload()?["books"].clone();
    Ok(workspace_model::snapshots(state)
        .into_iter()
        .any(|snapshot| is_used(snapshot, &examples)))
}

fn is_used(snapshot: &Value, examples: &Value) -> bool {
    let has_sessions = snapshot["sessions"]
        .as_array()
        .is_some_and(|sessions| !sessions.is_empty());
    let has_completions = snapshot["schedule_completions"]
        .as_object()
        .is_some_and(|completions| !completions.is_empty());
    has_sessions
        || has_completions
        || records(&snapshot["books"])
            .any(|book| !records(examples).any(|example| is_untouched(book, example)))
}

fn records(list: &Value) -> impl Iterator<Item = &Value> {
    list.as_array().into_iter().flatten()
}

/// Saving a book adds and drops fields, so only fields both have are compared.
fn is_untouched(book: &Value, example: &Value) -> bool {
    book["book_id"] == example["book_id"]
        && example
            .as_object()
            .into_iter()
            .flatten()
            .all(|(field, value)| book.get(field).is_none_or(|saved| saved == value))
}

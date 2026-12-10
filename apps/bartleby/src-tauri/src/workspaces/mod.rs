//! File-backed workspace operations for the desktop app.
//!
//! The rules live in `bartleby_core::workspaces`. Every operation here takes the
//! process-wide state write lock, loads the canonical envelope from the data
//! directory, runs the rule on it, and persists the result in one journal transaction,
//! so creation, deletion, archival, and book transfers are all-or-nothing.
#[cfg(test)]
pub(crate) mod test_support;
#[cfg(test)]
mod tests;

use std::path::Path;

use bartleby_core::workspaces as rules;
use bartleby_core::workspaces::{catalog, save, TransferOutcome};
pub use bartleby_core::workspaces::{
    CompletionRequest, CreateRequest, DeleteRequest, SaveRequest, TransferRequest, TransferResult,
    WorkspaceCatalog, WorkspaceCreated, WorkspaceLoad, WorkspaceSnapshotEntry,
};
use serde_json::{json, Value};

use crate::state_store::{self, LoadResult};

/// Projects a startup load onto its active workspace and attaches the catalog.
pub fn project_active_load(load_result: LoadResult) -> Result<Value, String> {
    let Some(workspace) = rules::active_load(&load_result.state)? else {
        return Ok(load_result.into_value());
    };
    let mut payload = load_result.with_state(workspace.state).into_value();
    payload["workspace"] = json!({
        "catalog": workspace.catalog,
        "needsReplan": workspace.needs_replan,
        "revision": workspace.revision,
        "workspaceId": workspace.workspace_id,
    });
    Ok(payload)
}

/// Records which workspace reopens on next launch. Opening reads with `load` first,
/// so this write stays off the switching path.
pub fn select(data_directory: &Path, workspace_id: &str) -> Result<(), String> {
    mutate_when(data_directory, |state| {
        let changed = rules::select(state, workspace_id)?;
        Ok(((), changed))
    })
}

/// Saves the renderer snapshot into its workspace after revision checks.
pub fn save_snapshot(data_directory: &Path, request: &SaveRequest) -> Result<Value, String> {
    state_store::with_state_write_lock(|| save_snapshot_locked(data_directory, request))
}

fn save_snapshot_locked(data_directory: &Path, request: &SaveRequest) -> Result<Value, String> {
    let current_state = state_store::load_canonical_state_for_write(data_directory)?;
    let (state, outcome) = save::apply_save(&current_state, request)?;
    let warning_message = state_store::persist_state_to_directory(data_directory, &state)?;
    let mut payload = serde_json::to_value(outcome)
        .map_err(|error| format!("Unable to encode save result: {error}"))?;
    if let Some(warning_message) = warning_message {
        payload["warningMessage"] = Value::String(warning_message);
    }
    Ok(payload)
}

pub fn list(data_directory: &Path) -> Result<WorkspaceCatalog, String> {
    read(data_directory, |state| Ok(catalog::catalog(state)))
}

pub fn load(data_directory: &Path, workspace_id: &str) -> Result<WorkspaceLoad, String> {
    read(data_directory, |state| {
        catalog::workspace_load(state, workspace_id)
    })
}

pub fn snapshots(data_directory: &Path) -> Result<Vec<WorkspaceSnapshotEntry>, String> {
    read(data_directory, |state| Ok(catalog::usable_snapshots(state)))
}

pub fn create(
    data_directory: &Path,
    request: &CreateRequest,
    default_settings: &Value,
) -> Result<WorkspaceCreated, String> {
    mutate(data_directory, |state| {
        rules::create(state, request, default_settings)
    })
}

pub fn rename(
    data_directory: &Path,
    workspace_id: &str,
    name: &str,
) -> Result<WorkspaceCatalog, String> {
    mutate(data_directory, |state| {
        rules::rename(state, workspace_id, name)
    })
}

pub fn set_archived(
    data_directory: &Path,
    workspace_id: &str,
    archived: bool,
) -> Result<WorkspaceCatalog, String> {
    mutate(data_directory, |state| {
        rules::set_archived(state, workspace_id, archived)
    })
}

pub fn delete(data_directory: &Path, request: &DeleteRequest) -> Result<WorkspaceCatalog, String> {
    mutate(data_directory, |state| rules::delete(state, request))
}

/// Moves books atomically; a dependency conflict returns without writing anything.
pub fn transfer_books(
    data_directory: &Path,
    request: &TransferRequest,
) -> Result<TransferResult, String> {
    mutate_when(data_directory, |state| {
        let result = rules::transfer_books(state, request)?;
        let should_persist = matches!(result.outcome, TransferOutcome::Moved(_));
        Ok((result, should_persist))
    })
}

pub fn set_session_completion(
    data_directory: &Path,
    request: &CompletionRequest,
) -> Result<WorkspaceCatalog, String> {
    mutate(data_directory, |state| {
        rules::set_session_completion(state, request)
    })
}

fn read<T>(
    data_directory: &Path,
    operation: impl FnOnce(&Value) -> Result<T, String>,
) -> Result<T, String> {
    let state = loaded_app_state(data_directory)?;
    operation(&state)
}

fn mutate<T>(
    data_directory: &Path,
    operation: impl FnOnce(&mut Value) -> Result<T, String>,
) -> Result<T, String> {
    mutate_when(data_directory, |state| {
        operation(state).map(|result| (result, true))
    })
}

fn mutate_when<T>(
    data_directory: &Path,
    operation: impl FnOnce(&mut Value) -> Result<(T, bool), String>,
) -> Result<T, String> {
    state_store::with_state_write_lock(|| mutate_locked(data_directory, operation))
}

fn mutate_locked<T>(
    data_directory: &Path,
    operation: impl FnOnce(&mut Value) -> Result<(T, bool), String>,
) -> Result<T, String> {
    let mut state = loaded_app_state(data_directory)?;
    let (result, should_persist) = operation(&mut state)?;
    if should_persist {
        state_store::persist_state_to_directory(data_directory, &state)?;
    }
    Ok(result)
}

fn loaded_app_state(data_directory: &Path) -> Result<Value, String> {
    let state = state_store::load_canonical_state_for_write(data_directory)?;
    rules::saved_app_state(&state)
}

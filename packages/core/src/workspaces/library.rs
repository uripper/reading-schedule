//! Workspace operations over a host's saved library.
//!
//! Each operation loads the application envelope from the host, runs one workspace rule
//! on it, and saves the result in one write, so creation, deletion, archival, and book
//! transfers are all-or-nothing. Reads and operations that change nothing never save.
//! A host whose commands can overlap runs each operation inside its own lock.
use serde_json::{json, Value};

use super::{
    catalog, save, CompletionRequest, CreateRequest, DeleteRequest, SaveRequest, TransferOutcome,
    TransferRequest, TransferResult, WorkspaceCatalog, WorkspaceCreated, WorkspaceLoad,
    WorkspaceSnapshotEntry,
};
use crate::host::LibraryStore;
use crate::state::LoadResult;

/// Projects a startup load onto its active workspace and attaches the catalog.
pub fn project_active_load(load_result: LoadResult) -> Result<Value, String> {
    let Some(workspace) = super::active_load(&load_result.state)? else {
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
pub fn select(host: &impl LibraryStore, workspace_id: &str) -> Result<(), String> {
    mutate_when(host, |state| {
        let changed = super::select(state, workspace_id)?;
        Ok(((), changed))
    })
}

/// Saves the renderer snapshot into its workspace after revision checks, passing on
/// any warning the host reports about the save.
pub fn save_snapshot(host: &impl LibraryStore, request: &SaveRequest) -> Result<Value, String> {
    let current_state = host.load_state()?;
    let (state, outcome) = save::apply_save(&current_state, request)?;
    let saved = host.save_state(&state)?;
    let mut payload = serde_json::to_value(outcome)
        .map_err(|error| format!("Unable to encode save result: {error}"))?;
    if let Some(warning_message) = saved.get("warningMessage") {
        payload["warningMessage"] = warning_message.clone();
    }
    Ok(payload)
}

pub fn list(host: &impl LibraryStore) -> Result<WorkspaceCatalog, String> {
    read(host, |state| Ok(catalog::catalog(state)))
}

pub fn load(host: &impl LibraryStore, workspace_id: &str) -> Result<WorkspaceLoad, String> {
    read(host, |state| catalog::workspace_load(state, workspace_id))
}

pub fn snapshots(host: &impl LibraryStore) -> Result<Vec<WorkspaceSnapshotEntry>, String> {
    read(host, |state| Ok(catalog::usable_snapshots(state)))
}

pub fn create(
    host: &impl LibraryStore,
    request: &CreateRequest,
    default_settings: &Value,
) -> Result<WorkspaceCreated, String> {
    mutate(host, |state| {
        super::create(state, request, default_settings)
    })
}

pub fn rename(
    host: &impl LibraryStore,
    workspace_id: &str,
    name: &str,
) -> Result<WorkspaceCatalog, String> {
    mutate(host, |state| super::rename(state, workspace_id, name))
}

pub fn set_archived(
    host: &impl LibraryStore,
    workspace_id: &str,
    archived: bool,
) -> Result<WorkspaceCatalog, String> {
    mutate(host, |state| {
        super::set_archived(state, workspace_id, archived)
    })
}

pub fn delete(
    host: &impl LibraryStore,
    request: &DeleteRequest,
) -> Result<WorkspaceCatalog, String> {
    mutate(host, |state| super::delete(state, request))
}

/// Moves books atomically; a dependency conflict returns without saving anything.
pub fn transfer_books(
    host: &impl LibraryStore,
    request: &TransferRequest,
) -> Result<TransferResult, String> {
    mutate_when(host, |state| {
        let result = super::transfer_books(state, request)?;
        let should_persist = matches!(result.outcome, TransferOutcome::Moved(_));
        Ok((result, should_persist))
    })
}

pub fn set_session_completion(
    host: &impl LibraryStore,
    request: &CompletionRequest,
) -> Result<WorkspaceCatalog, String> {
    mutate(host, |state| super::set_session_completion(state, request))
}

fn read<T>(
    host: &impl LibraryStore,
    operation: impl FnOnce(&Value) -> Result<T, String>,
) -> Result<T, String> {
    let state = super::saved_app_state(&host.load_state()?)?;
    operation(&state)
}

fn mutate<T>(
    host: &impl LibraryStore,
    operation: impl FnOnce(&mut Value) -> Result<T, String>,
) -> Result<T, String> {
    mutate_when(host, |state| operation(state).map(|result| (result, true)))
}

/// Runs `operation` on a copy and saves the copy only when it succeeds and asks to.
fn mutate_when<T>(
    host: &impl LibraryStore,
    operation: impl FnOnce(&mut Value) -> Result<(T, bool), String>,
) -> Result<T, String> {
    let mut state = super::saved_app_state(&host.load_state()?)?;
    let (result, should_persist) = operation(&mut state)?;
    if should_persist {
        host.save_state(&state)?;
    }
    Ok(result)
}

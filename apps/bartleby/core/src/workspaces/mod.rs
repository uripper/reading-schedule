//! Rules for workspaces: independent reading and planning environments.
//!
//! The renderer holds exactly one workspace (the active one) in memory and exchanges
//! version 1 planner snapshots with these operations. Each rule takes the application
//! envelope as a value and changes it in place; `library` runs a rule over a host's
//! saved library: one load, the rule, and one save. That keeps creation, deletion,
//! archival, and book transfers all-or-nothing. See `workspace_model` for the storage
//! decision.
pub mod catalog;
pub mod completion;
pub mod library;
#[cfg(test)]
mod library_tests;
pub mod lifecycle;
pub mod requests;
pub mod save;
mod save_guard;
#[cfg(any(test, feature = "test-support"))]
pub mod test_support;
#[cfg(test)]
mod tests;
#[cfg(test)]
mod tests_save;
#[cfg(test)]
mod tests_transfer;
#[cfg(test)]
mod tests_transfer_dependencies;
pub mod transfer;
mod transfer_dependencies;
mod transfer_rows;

use serde::Serialize;
use serde_json::Value;

use crate::workspace_model;
pub use catalog::{WorkspaceCatalog, WorkspaceLoad, WorkspaceSnapshotEntry};
pub use requests::{CompletionRequest, CreateRequest, DeleteRequest, SaveRequest, TransferRequest};
pub use transfer::TransferOutcome;

#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct WorkspaceCreated {
    pub catalog: WorkspaceCatalog,
    pub workspace_id: String,
}

#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct TransferResult {
    pub catalog: WorkspaceCatalog,
    pub outcome: TransferOutcome,
}

/// Loads the active workspace of a startup state, or `None` when nothing is saved yet.
pub fn active_load(state: &Value) -> Result<Option<WorkspaceLoad>, String> {
    if state.is_null() {
        return Ok(None);
    }
    let state = workspace_model::ensure_app_state(state)?;
    let active_id = workspace_model::active_workspace_id(&state)
        .unwrap_or_default()
        .to_string();
    catalog::workspace_load(&state, &active_id).map(Some)
}

/// Records which workspace reopens on next launch and reports whether it changed.
pub fn select(state: &mut Value, workspace_id: &str) -> Result<bool, String> {
    let previous_id = workspace_model::active_workspace_id(state).map(str::to_string);
    lifecycle::activate(state, workspace_id)?;
    Ok(previous_id.as_deref() != Some(workspace_id))
}

pub fn create(
    state: &mut Value,
    request: &CreateRequest,
    default_settings: &Value,
) -> Result<WorkspaceCreated, String> {
    let workspace_id = lifecycle::create(state, request, default_settings)?;
    Ok(WorkspaceCreated {
        catalog: catalog::catalog(state),
        workspace_id,
    })
}

pub fn rename(
    state: &mut Value,
    workspace_id: &str,
    name: &str,
) -> Result<WorkspaceCatalog, String> {
    lifecycle::rename(state, workspace_id, name)?;
    Ok(catalog::catalog(state))
}

pub fn set_archived(
    state: &mut Value,
    workspace_id: &str,
    archived: bool,
) -> Result<WorkspaceCatalog, String> {
    lifecycle::set_archived(state, workspace_id, archived)?;
    Ok(catalog::catalog(state))
}

pub fn delete(state: &mut Value, request: &DeleteRequest) -> Result<WorkspaceCatalog, String> {
    lifecycle::delete(state, request)?;
    Ok(catalog::catalog(state))
}

/// Moves books atomically. A dependency conflict leaves `state` unchanged, which the
/// host sees as an outcome other than `Moved`.
pub fn transfer_books(
    state: &mut Value,
    request: &TransferRequest,
) -> Result<TransferResult, String> {
    let outcome = transfer::transfer_books(state, request)?;
    Ok(TransferResult {
        catalog: catalog::catalog(state),
        outcome,
    })
}

pub fn set_session_completion(
    state: &mut Value,
    request: &CompletionRequest,
) -> Result<WorkspaceCatalog, String> {
    completion::set_session_completion(state, request)?;
    Ok(catalog::catalog(state))
}

/// Upgrades a stored state to the current envelope, refusing a store with nothing saved.
pub fn saved_app_state(state: &Value) -> Result<Value, String> {
    if state.is_null() {
        return Err(
            "Bartleby has no saved data yet. Add a book or change a setting first, then try again."
                .to_string(),
        );
    }
    workspace_model::ensure_app_state(state)
}

fn snapshot_of<'a>(state: &'a Value, workspace_id: &str) -> Result<&'a Value, String> {
    workspace_model::find_workspace(state, workspace_id)
        .and_then(|entry| entry.get(workspace_model::KEY_SNAPSHOT))
        .ok_or_else(|| format!("Workspace {workspace_id} does not exist."))
}

fn snapshot_mut<'a>(state: &'a mut Value, workspace_id: &str) -> Result<&'a mut Value, String> {
    workspace_model::find_workspace_mut(state, workspace_id)
        .and_then(|entry| entry.get_mut(workspace_model::KEY_SNAPSHOT))
        .ok_or_else(|| format!("Workspace {workspace_id} does not exist."))
}

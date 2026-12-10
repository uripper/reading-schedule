//! Tauri command handlers for workspace persistence and lifecycle operations. Each one
//! that changes the library runs as one `DesktopHost` transaction.
use bartleby_core::workspaces::library;
use bartleby_core::workspaces::{
    CompletionRequest, CreateRequest, DeleteRequest, SaveRequest, TransferRequest, TransferResult,
    WorkspaceCatalog, WorkspaceCreated, WorkspaceLoad, WorkspaceSnapshotEntry,
};
use serde_json::Value;
use tauri::AppHandle;

use crate::desktop_host::DesktopHost;
use crate::{native_planner, state_store};

#[tauri::command]
pub fn state_load(app: AppHandle) -> Result<Value, String> {
    library::project_active_load(state_store::load_app_state(&app)?)
}

#[tauri::command]
pub fn state_save(app: AppHandle, request: SaveRequest) -> Result<Value, String> {
    DesktopHost::new(app).transaction(|host| library::save_snapshot(host, &request))
}

#[tauri::command]
pub fn workspace_list(app: AppHandle) -> Result<WorkspaceCatalog, String> {
    library::list(&DesktopHost::new(app))
}

#[tauri::command]
pub fn workspace_load(app: AppHandle, workspace_id: String) -> Result<WorkspaceLoad, String> {
    library::load(&DesktopHost::new(app), &workspace_id)
}

#[tauri::command]
pub fn workspace_snapshots(app: AppHandle) -> Result<Vec<WorkspaceSnapshotEntry>, String> {
    library::snapshots(&DesktopHost::new(app))
}

#[tauri::command]
pub fn workspace_select(app: AppHandle, workspace_id: String) -> Result<(), String> {
    DesktopHost::new(app).transaction(|host| library::select(host, &workspace_id))
}

#[tauri::command]
pub fn workspace_create(
    app: AppHandle,
    request: CreateRequest,
) -> Result<WorkspaceCreated, String> {
    let default_settings = native_planner::sample_payload()?["settings"].clone();
    DesktopHost::new(app).transaction(|host| library::create(host, &request, &default_settings))
}

#[tauri::command]
pub fn workspace_rename(
    app: AppHandle,
    workspace_id: String,
    name: String,
) -> Result<WorkspaceCatalog, String> {
    DesktopHost::new(app).transaction(|host| library::rename(host, &workspace_id, &name))
}

#[tauri::command]
pub fn workspace_set_archived(
    app: AppHandle,
    workspace_id: String,
    archived: bool,
) -> Result<WorkspaceCatalog, String> {
    DesktopHost::new(app).transaction(|host| library::set_archived(host, &workspace_id, archived))
}

#[tauri::command]
pub fn workspace_delete(
    app: AppHandle,
    request: DeleteRequest,
) -> Result<WorkspaceCatalog, String> {
    DesktopHost::new(app).transaction(|host| library::delete(host, &request))
}

#[tauri::command]
pub fn workspace_transfer_books(
    app: AppHandle,
    request: TransferRequest,
) -> Result<TransferResult, String> {
    DesktopHost::new(app).transaction(|host| library::transfer_books(host, &request))
}

#[tauri::command]
pub fn workspace_set_session_completion(
    app: AppHandle,
    request: CompletionRequest,
) -> Result<WorkspaceCatalog, String> {
    DesktopHost::new(app).transaction(|host| library::set_session_completion(host, &request))
}

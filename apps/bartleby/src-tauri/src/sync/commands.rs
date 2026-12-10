//! Narrow Tauri boundary for account controls.
use tauri::AppHandle;

use super::engine::{self, AccountStatus};
use bartleby_core::sync::initial::FirstSyncChoice;

#[tauri::command]
pub fn account_status(app: AppHandle) -> Result<AccountStatus, String> {
    engine::status(&app)
}

#[tauri::command]
pub async fn account_request_email_link(app: AppHandle, email: String) -> Result<(), String> {
    engine::request_email_link(&app, &email).await
}

#[tauri::command]
pub fn account_start_google_sign_in(app: AppHandle) -> Result<String, String> {
    engine::start_google_sign_in(&app)
}

#[tauri::command]
pub async fn account_complete_sign_in(app: AppHandle, url: String) -> Result<(), String> {
    engine::complete_sign_in(&app, &url).await
}

#[tauri::command]
pub async fn account_sync_now(
    app: AppHandle,
    choice: Option<FirstSyncChoice>,
) -> Result<bool, String> {
    engine::sync_now(&app, choice).await
}

#[tauri::command]
pub async fn account_apply_changes(app: AppHandle) -> Result<(), String> {
    engine::apply_changes(&app)
}

#[tauri::command]
pub fn account_sign_out(app: AppHandle) -> Result<(), String> {
    engine::sign_out(&app)
}

#[tauri::command]
pub async fn account_delete_cloud_data(app: AppHandle) -> Result<(), String> {
    engine::delete_cloud_data(&app).await
}

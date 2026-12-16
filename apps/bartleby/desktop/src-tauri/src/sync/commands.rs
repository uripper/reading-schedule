//! Narrow Tauri boundary for account controls.
use tauri::AppHandle;

use crate::desktop_host::DesktopHost;
use bartleby_core::sync::engine::{self, AccountStatus};
use bartleby_core::sync::initial::FirstSyncChoice;

#[tauri::command]
pub fn account_status(app: AppHandle) -> Result<AccountStatus, String> {
    engine::status(&DesktopHost::new(app))
}

#[tauri::command]
pub async fn account_request_email_link(app: AppHandle, email: String) -> Result<(), String> {
    engine::request_email_link(&DesktopHost::new(app), &email).await
}

#[tauri::command]
pub fn account_start_google_sign_in(app: AppHandle) -> Result<String, String> {
    engine::start_google_sign_in(&DesktopHost::new(app))
}

#[tauri::command]
pub async fn account_complete_sign_in(app: AppHandle, url: String) -> Result<(), String> {
    engine::complete_sign_in(&DesktopHost::new(app), &url).await
}

#[tauri::command]
pub async fn account_sync_now(
    app: AppHandle,
    choice: Option<FirstSyncChoice>,
) -> Result<bool, String> {
    engine::sync_now(&DesktopHost::new(app), choice).await
}

/// Holds the state write lock throughout, so no renderer save lands between reading
/// the latest library and saving the merged one.
#[tauri::command]
pub async fn account_apply_changes(app: AppHandle) -> Result<(), String> {
    DesktopHost::new(app).applying_sync_changes(engine::apply_changes)
}

#[tauri::command]
pub fn account_sign_out(app: AppHandle) -> Result<(), String> {
    engine::sign_out(&DesktopHost::new(app))
}

#[tauri::command]
pub async fn account_delete_cloud_data(app: AppHandle) -> Result<(), String> {
    engine::delete_cloud_data(&DesktopHost::new(app)).await
}

//! Narrow Tauri boundary for account controls.
use tauri::AppHandle;

use super::engine::{self, AccountStatus, SignInResult};
use super::initial::FirstSyncChoice;

#[tauri::command]
pub fn account_status(app: AppHandle) -> Result<AccountStatus, String> {
    engine::status(&app)
}

#[tauri::command]
pub async fn account_request_code(email: String) -> Result<(), String> {
    engine::request_code(&email).await
}

#[tauri::command]
pub async fn account_verify_code(
    app: AppHandle,
    email: String,
    code: String,
) -> Result<SignInResult, String> {
    engine::verify_code(&app, &email, &code).await
}

#[tauri::command]
pub async fn account_enter_recovery_key(
    app: AppHandle,
    recovery_key: String,
) -> Result<(), String> {
    engine::enter_recovery_key(&app, &recovery_key).await
}

#[tauri::command]
pub async fn account_sync_now(
    app: AppHandle,
    choice: Option<FirstSyncChoice>,
) -> Result<bool, String> {
    engine::sync_now(&app, choice).await
}

#[tauri::command]
pub fn account_sign_out(app: AppHandle) -> Result<(), String> {
    engine::sign_out(&app)
}

#[tauri::command]
pub async fn account_delete_cloud_data(app: AppHandle) -> Result<(), String> {
    engine::delete_cloud_data(&app).await
}

//! Tauri command handlers for the Bartleby migration foundation.
#[cfg(target_os = "android")]
use crate::app_update;
#[cfg(desktop)]
use crate::window_zoom;
use crate::{app_paths, cover_store, data_archive, native_planner, state_store};
use bartleby_core::planning::PlanResponse;
use serde_json::Value;
use std::time::Instant;

/// Reads mounted Kobo progress off the UI thread; no device writes are performed.
#[cfg(desktop)]
#[tauri::command]
pub async fn kobo_read_progress(
    database_path: String,
) -> Result<crate::kobo::KoboSnapshot, String> {
    tauri::async_runtime::spawn_blocking(move || crate::kobo::read_progress(&database_path))
        .await
        .map_err(|error| format!("Kobo read task failed: {error}"))?
}

#[tauri::command]
pub fn app_data_export(app: tauri::AppHandle) -> Result<data_archive::AppDataExport, String> {
    data_archive::export_app_data(&app)
}

#[tauri::command]
pub fn app_data_import(
    app: tauri::AppHandle,
    payload_json: String,
) -> Result<data_archive::AppDataImportResult, String> {
    state_store::with_state_write_lock(|| data_archive::import_app_data(&app, &payload_json))
}

/// Saves a backup where the reader chooses; false if they leave the save screen.
#[cfg(mobile)]
#[tauri::command]
pub async fn app_data_save(app: tauri::AppHandle) -> Result<bool, String> {
    tauri::async_runtime::spawn_blocking(move || data_archive::save_app_data(&app))
        .await
        .map_err(|error| format!("Backup task join error: {error}"))?
}

/// The published release, if newer than this one; Android has no in-app updater.
#[cfg(target_os = "android")]
#[tauri::command]
pub async fn app_update_check(
    app: tauri::AppHandle,
) -> Result<Option<app_update::AvailableRelease>, String> {
    app_update::latest_release(app.package_info().version.clone()).await
}

#[tauri::command]
pub async fn books_search(
    query: String,
    author: bool,
) -> Result<bartleby_core::book_search::SearchResponse, String> {
    bartleby_core::book_search::search_books(&query, author).await
}

#[tauri::command]
pub async fn cover_download(
    app: tauri::AppHandle,
    url: Option<String>,
    book_id: Option<String>,
) -> Result<String, String> {
    cover_store::download_cover(&app, url, book_id).await
}

#[tauri::command]
pub async fn cover_import(
    app: tauri::AppHandle,
    data_url: Option<String>,
    book_id: Option<String>,
) -> Result<String, String> {
    cover_store::import_cover(&app, data_url, book_id).await
}

#[tauri::command]
pub async fn state_run_maintenance(
    app: tauri::AppHandle,
) -> Result<state_store::StateMaintenanceResult, String> {
    let data_directory = app_paths::canonical_data_directory(&app)?;
    tauri::async_runtime::spawn_blocking(move || {
        state_store::with_state_write_lock(|| state_store::run_state_maintenance(&data_directory))
    })
    .await
    .map_err(|error| format!("State maintenance task join error: {error}"))?
}

#[tauri::command]
pub async fn plan_generate(
    payload: Value,
    plan_cache_state: tauri::State<'_, bartleby_core::planning::PlanCacheState>,
) -> Result<PlanResponse, String> {
    let command_started_at = Instant::now();
    let shared_cache = plan_cache_state.shared();
    let latest_request_id = plan_cache_state.latest_request_id();
    let request_id = plan_cache_state.next_request_id();
    tauri::async_runtime::spawn_blocking(move || {
        let request = bartleby_core::planning::PlanRequest::new(&latest_request_id, request_id);
        bartleby_core::planning::generate_plan_timed(
            &shared_cache,
            request,
            bartleby_core::planning::TimedPlanInput {
                command_started_at,
                payload,
            },
        )
    })
    .await
    .map_err(|error| format!("Planner task join error: {error}"))?
}

#[tauri::command]
pub fn settings_defaults() -> Result<Value, String> {
    native_planner::default_settings()
}

#[cfg(desktop)]
#[tauri::command]
pub fn window_zoom_in(
    app: tauri::AppHandle,
    window: tauri::WebviewWindow,
    zoom_state: tauri::State<'_, window_zoom::ZoomState>,
) -> Result<f64, String> {
    window_zoom::zoom_in(app, zoom_state, window)
}

#[cfg(desktop)]
#[tauri::command]
pub fn window_zoom_out(
    app: tauri::AppHandle,
    window: tauri::WebviewWindow,
    zoom_state: tauri::State<'_, window_zoom::ZoomState>,
) -> Result<f64, String> {
    window_zoom::zoom_out(app, zoom_state, window)
}

#[cfg(desktop)]
#[tauri::command]
pub fn window_zoom_reset(
    app: tauri::AppHandle,
    window: tauri::WebviewWindow,
    zoom_state: tauri::State<'_, window_zoom::ZoomState>,
) -> Result<f64, String> {
    window_zoom::zoom_reset(app, zoom_state, window)
}

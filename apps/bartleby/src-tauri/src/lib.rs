//! Boots the shared app; desktop integrations are excluded from the Android spike.
mod app_paths;
#[cfg(any(target_os = "android", test))]
mod app_update;
mod commands;
mod cover_store;
mod data_archive;
mod desktop_host;
#[cfg(desktop)]
mod kobo;
use bartleby_planner as native_planner;
#[cfg(desktop)]
use tauri::Manager;
mod state_recover_cli;
mod state_store;
pub mod sync;
#[cfg(desktop)]
mod window_zoom;
mod workspace_commands;
#[cfg(test)]
mod workspaces;
#[cfg(any(target_os = "linux", all(debug_assertions, windows)))]
use tauri_plugin_deep_link::DeepLinkExt;

pub use native_planner::benchmark::run_planner_benchmark;
pub use state_recover_cli::recover_state_from_args;
pub use state_store::RecoverySummary;

#[cfg(test)]
mod data_archive_tests;
#[cfg(test)]
mod desktop_host_tests;
#[cfg(test)]
mod state_store_cover_tests;
#[cfg(test)]
mod state_store_tests;
#[cfg(test)]
mod workspace_migration_tests;
#[cfg(test)]
mod workspace_storage_tests;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
// Tauri expands this macro into generated support code we do not own.
#[allow(clippy::disallowed_macros, clippy::disallowed_types)]
pub fn run() {
    let context = tauri::generate_context!();
    let builder =
        tauri::Builder::default().manage(bartleby_core::planning::PlanCacheState::default());
    #[cfg(desktop)]
    let builder = builder.manage(window_zoom::ZoomState::default());
    #[cfg(desktop)]
    let builder = builder.plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| {
        focus_existing_window(app);
    }));
    // Rust writes backups through it; no capability exposes it to the web view.
    #[cfg(mobile)]
    let builder = builder.plugin(tauri_plugin_fs::init());
    builder
        .plugin(tauri_plugin_deep_link::init())
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_keyring_store::Builder::new().build())
        .plugin(tauri_plugin_process::init())
        .plugin(tauri_plugin_dialog::init())
        .setup(|_app| {
            #[cfg(any(target_os = "linux", all(debug_assertions, windows)))]
            _app.deep_link().register_all()?;
            #[cfg(all(desktop, not(debug_assertions)))]
            _app.handle()
                .plugin(tauri_plugin_updater::Builder::new().build())?;
            #[cfg(desktop)]
            window_zoom::initialize(_app.handle())?;
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            sync::commands::account_status,
            sync::commands::account_request_email_link,
            sync::commands::account_start_google_sign_in,
            sync::commands::account_complete_sign_in,
            sync::commands::account_sync_now,
            sync::commands::account_apply_changes,
            sync::commands::account_sign_out,
            sync::commands::account_delete_cloud_data,
            commands::app_data_export,
            commands::app_data_import,
            #[cfg(mobile)]
            commands::app_data_save,
            #[cfg(target_os = "android")]
            commands::app_update_check,
            commands::books_search,
            commands::cover_download,
            commands::cover_import,
            #[cfg(desktop)]
            commands::kobo_read_progress,
            commands::plan_generate,
            commands::settings_defaults,
            commands::state_run_maintenance,
            #[cfg(desktop)]
            commands::window_zoom_in,
            #[cfg(desktop)]
            commands::window_zoom_out,
            #[cfg(desktop)]
            commands::window_zoom_reset,
            workspace_commands::state_load,
            workspace_commands::state_save,
            workspace_commands::workspace_create,
            workspace_commands::workspace_delete,
            workspace_commands::workspace_list,
            workspace_commands::workspace_load,
            workspace_commands::workspace_rename,
            workspace_commands::workspace_select,
            workspace_commands::workspace_set_archived,
            workspace_commands::workspace_set_session_completion,
            workspace_commands::workspace_snapshots,
            workspace_commands::workspace_transfer_books,
        ])
        .run(context)
        .expect("error while running tauri application");
}

#[cfg(desktop)]
fn focus_existing_window(app: &tauri::AppHandle) {
    if let Some(window) = app.get_webview_window("main") {
        let _ = window.set_focus();
    }
}

//! Oblomov's native host: one window showing the frontend.

/// Starts the app. Android and iOS enter here; desktop enters through `main`.
#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_deep_link::init())
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_notification::init())
        .setup(|app| {
            #[cfg(mobile)]
            app.handle().plugin(tauri_plugin_haptics::init())?;
            #[cfg(not(mobile))]
            let _ = app;
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("Oblomov's window could not start");
}

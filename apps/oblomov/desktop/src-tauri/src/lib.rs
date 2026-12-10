//! Oblomov's native host: one window showing the frontend.

/// Starts the app. Android and iOS enter here; desktop enters through `main`.
#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .run(tauri::generate_context!())
        .expect("Oblomov's window could not start");
}

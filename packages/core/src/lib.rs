//! Platform-free Bartleby rules shared by the desktop app and the browser host.
//!
//! Nothing here touches the file system, SQLite, Tauri, or the network: hosts load and
//! persist state themselves and call these rules on the values they hold.
pub mod backup;
pub mod book_search;
pub mod covers;
pub mod https;
pub mod planning;
pub mod state;
pub mod sync;
pub mod workspace_model;
pub mod workspaces;

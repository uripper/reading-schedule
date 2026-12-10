//! Platform-free Bartleby rules shared by the desktop app and the browser host.
//!
//! Nothing here touches the file system, SQLite, or Tauri: hosts provide storage
//! through the traits in `host`, and only `https` clients reach the network.
pub mod backup;
pub mod book_search;
pub mod covers;
pub mod host;
pub mod https;
pub mod planning;
pub mod state;
pub mod sync;
pub mod web;
pub mod workspace_model;
pub mod workspaces;

//! Desktop sync host: keyring, files, and Tauri commands around the shared rules in `bartleby_core::sync`.
pub mod base;
pub mod commands;
pub mod credentials;
pub mod engine;

#[cfg(test)]
mod base_tests;
#[cfg(test)]
mod engine_tests;

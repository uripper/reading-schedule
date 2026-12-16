//! Saved-state rules: reading stored JSON and upgrading old snapshots to the current envelope.
mod json_parse;
mod migrations;
mod types;

pub use json_parse::parse_state_value;
pub use migrations::{migrate_loaded_state, with_migration_warning, MigrationResult};
pub use types::*;

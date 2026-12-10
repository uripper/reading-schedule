//! File-backed fixtures for desktop tests: temporary data directories and readers for
//! the persisted application envelope. Pure planner fixtures come from the core crate.
use std::env;
use std::fs;
use std::path::{Path, PathBuf};

use bartleby_core::workspace_model::{self, KEY_SNAPSHOT};
use serde_json::{json, Value};
use uuid::Uuid;

use super::{create, save_snapshot, CreateRequest};
use crate::state_store;
pub use bartleby_core::workspaces::test_support::{
    active_snapshot, book, planner_snapshot, save_request, DAILY_GOAL_MINUTES,
    SECOND_WORKSPACE_NAME, TODAY,
};

/// Data directory removed when the test finishes, pass or fail.
pub struct TestDirectory {
    pub path: PathBuf,
}

impl TestDirectory {
    pub fn new(name: &str) -> Self {
        let path = env::temp_dir().join(format!("bartleby-workspaces-{name}-{}", Uuid::new_v4()));
        Self { path }
    }
}

impl Drop for TestDirectory {
    fn drop(&mut self) {
        let _ = fs::remove_dir_all(&self.path);
    }
}

pub fn create_named(directory: &Path, name: &str) -> String {
    let request = CreateRequest {
        inherit_settings_from: None,
        name: name.to_string(),
    };
    create(directory, &request, &json!({}))
        .expect("expected workspace creation")
        .workspace_id
}

/// Seeds the default workspace and a second workspace holding `target_snapshot`.
pub fn seed_two(directory: &Path, source_snapshot: Value, target_snapshot: Value) -> String {
    save_snapshot(directory, &save_request(None, source_snapshot)).expect("expected first save");
    let target_id = create_named(directory, SECOND_WORKSPACE_NAME);
    save_snapshot(directory, &save_request(Some(&target_id), target_snapshot))
        .expect("expected second workspace save");
    target_id
}

pub fn stored_state(directory: &Path) -> Value {
    state_store::load_state_value_from_directory(directory)
}

pub fn stored_snapshot(directory: &Path, workspace_id: &str) -> Value {
    workspace_model::find_workspace(&stored_state(directory), workspace_id)
        .expect("expected stored workspace")[KEY_SNAPSHOT]
        .clone()
}

pub fn stored_book(directory: &Path, workspace_id: &str, book_id: &str) -> Option<Value> {
    stored_snapshot(directory, workspace_id)["books"]
        .as_array()?
        .iter()
        .find(|book| book["book_id"] == book_id)
        .cloned()
}

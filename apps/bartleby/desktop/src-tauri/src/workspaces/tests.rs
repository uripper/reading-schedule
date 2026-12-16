//! Tests for the core workspace operations over `DesktopLibrary`: what reaches the
//! data directory, and what does not.
use std::fs;

use bartleby_core::state::LoadResult;
use bartleby_core::workspace_model::{self, DEFAULT_WORKSPACE_ID};
use bartleby_core::workspaces::library::{load, project_active_load, select, transfer_books};
use bartleby_core::workspaces::test_support::transfer_request;
use bartleby_core::workspaces::TransferOutcome;
use serde_json::{json, Value};

use super::test_support::{
    book, library_at, planner_snapshot, seed_two, stored_state, TestDirectory,
    SECOND_WORKSPACE_NAME,
};
use crate::state_store::paths::sqlite_state_path;

/// `book-b` comes after `book-a`, so moving `book-a` alone splits the pair.
fn chained_snapshot() -> Value {
    let mut blocked = book("book-b", "Emma");
    blocked["blocked_by"] = json!("book-a");
    planner_snapshot(vec![book("book-a", "Dune"), blocked])
}

#[test]
fn transfer_conflict_writes_nothing() {
    let directory = TestDirectory::new("wrapper-conflict");
    let target_id = seed_two(
        &directory.path,
        chained_snapshot(),
        planner_snapshot(vec![]),
    );
    let state_before = stored_state(&directory.path);
    let file_before = fs::read(sqlite_state_path(&directory.path)).expect("expected state file");

    let result = transfer_books(
        &library_at(&directory.path),
        &transfer_request(&target_id, &["book-a"]),
    )
    .expect("expected conflict outcome");

    assert!(matches!(result.outcome, TransferOutcome::Conflict { .. }));
    assert_eq!(stored_state(&directory.path), state_before);
    let file_after = fs::read(sqlite_state_path(&directory.path)).expect("expected state file");
    assert!(file_before == file_after, "state file changed");
}

#[test]
fn select_persists_the_active_workspace() {
    let directory = TestDirectory::new("wrapper-select");
    let target_id = seed_two(
        &directory.path,
        chained_snapshot(),
        planner_snapshot(vec![]),
    );
    assert_eq!(active_id(&directory), DEFAULT_WORKSPACE_ID);

    select(&library_at(&directory.path), &target_id).expect("expected selection");

    assert_eq!(active_id(&directory), target_id);
    let loaded = load(&library_at(&directory.path), &target_id).expect("expected load");
    assert_eq!(loaded.catalog.active_workspace_id, target_id);
    let names: Vec<_> = loaded
        .catalog
        .workspaces
        .iter()
        .map(|w| w.name.as_str())
        .collect();
    assert!(names.contains(&SECOND_WORKSPACE_NAME));
}

fn active_id(directory: &TestDirectory) -> String {
    workspace_model::active_workspace_id(&stored_state(&directory.path))
        .expect("expected active workspace")
        .to_string()
}

fn load_result(state: Value) -> LoadResult {
    LoadResult {
        source: "sqlite",
        source_path: "/data/state.sqlite".to_string(),
        state,
        warning_code: None,
        warning_message: None,
    }
}

#[test]
fn fresh_load_projects_without_a_workspace_entry() {
    let payload = project_active_load(load_result(Value::Null)).expect("expected payload");

    assert_eq!(payload["state"], Value::Null);
    assert!(payload.get("workspace").is_none());
    assert_eq!(payload["source"], "sqlite");
    assert_eq!(payload["sourcePath"], "/data/state.sqlite");
}

#[test]
fn saved_load_projects_the_active_workspace_with_its_catalog() {
    let directory = TestDirectory::new("wrapper-project");
    seed_two(
        &directory.path,
        chained_snapshot(),
        planner_snapshot(vec![]),
    );
    let state = stored_state(&directory.path);

    let payload = project_active_load(load_result(state)).expect("expected payload");

    assert_eq!(payload["workspace"]["workspaceId"], DEFAULT_WORKSPACE_ID);
    assert_eq!(payload["workspace"]["needsReplan"], false);
    assert_eq!(
        payload["workspace"]["catalog"]["workspaces"]
            .as_array()
            .map(Vec::len),
        Some(2)
    );
    assert_eq!(payload["state"]["books"].as_array().map(Vec::len), Some(2));
}

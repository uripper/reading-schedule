//! Shared fixtures for workspace operation tests: planner snapshots and an in-memory
//! store that stands in for a host's persisted application envelope.
use std::cell::RefCell;

use serde_json::{json, Value};

use super::requests::{DependencyPolicy, ShelfPolicy};
use super::{
    saved_app_state, CompletionRequest, CreateRequest, DeleteRequest, SaveRequest, TransferRequest,
    TransferResult, WorkspaceCatalog, WorkspaceCreated, WorkspaceLoad, WorkspaceSnapshotEntry,
};
use crate::workspace_model::{self, DEFAULT_WORKSPACE_ID, KEY_SNAPSHOT};

pub const PAST_DAY: &str = "2026-06-09";
pub const TODAY: &str = "2026-06-10";
pub const FUTURE_DAY: &str = "2026-06-11";
pub const LATER_DAY: &str = "2026-06-12";
pub const DAILY_GOAL_MINUTES: i64 = 45;
pub const BOOK_PRIORITY: i64 = 2;
pub const BOOK_PROGRESS_PERCENT: f64 = 37.5;
pub const SECOND_WORKSPACE_NAME: &str = "Book Club";

pub fn book(book_id: &str, title: &str) -> Value {
    json!({
        "blocked_by": null,
        "book_id": book_id,
        "collections": ["Favorites"],
        "cover_local_path": format!("/covers/{book_id}.jpg"),
        "deadline": "2026-07-01",
        "priority": BOOK_PRIORITY,
        "progress_percent": BOOK_PROGRESS_PERCENT,
        "shelf": "Nightstand",
        "status": "in_progress",
        "title": title,
    })
}

/// Version 1 planner snapshot as the renderer sends it.
pub fn planner_snapshot(books: Vec<Value>) -> Value {
    json!({
        "blocked_day_books": {},
        "books": books,
        "last_result": null,
        "preferences": { "dailyGoalMinutes": DAILY_GOAL_MINUTES, "theme": "dark" },
        "schedule_completions": {},
        "sessions": [],
        "settings": { "start_date": PAST_DAY },
        "state_version": 1,
    })
}

pub fn save_request(workspace_id: Option<&str>, snapshot: Value) -> SaveRequest {
    SaveRequest {
        expected_revision: None,
        state: snapshot,
        workspace_id: workspace_id.map(str::to_string),
    }
}

/// Moves `book_ids` from the default workspace, rejecting dependency conflicts.
pub fn transfer_request(target_id: &str, book_ids: &[&str]) -> TransferRequest {
    TransferRequest {
        book_ids: book_ids.iter().map(|id| (*id).to_string()).collect(),
        dependency_policy: DependencyPolicy::Reject,
        restore_books: None,
        shelf_policy: ShelfPolicy::Keep,
        source_workspace_id: DEFAULT_WORKSPACE_ID.to_string(),
        target_workspace_id: target_id.to_string(),
        today: TODAY.to_string(),
    }
}

/// Returns the active workspace's merged planner snapshot, or a version 1 state itself.
pub fn active_snapshot(state: &Value) -> Value {
    if !workspace_model::is_app_state(state) {
        return state.clone();
    }
    let active_id = workspace_model::active_workspace_id(state).unwrap_or(DEFAULT_WORKSPACE_ID);
    workspace_model::find_workspace(state, active_id)
        .map(|entry| workspace_model::project_snapshot(state, entry))
        .unwrap_or_default()
}

/// The application envelope a host would persist, held in memory.
pub struct TestStore {
    state: RefCell<Value>,
}

impl TestStore {
    pub fn new() -> Self {
        Self {
            state: RefCell::new(Value::Null),
        }
    }

    fn read<T>(&self, operation: impl FnOnce(&Value) -> Result<T, String>) -> Result<T, String> {
        let state = saved_app_state(&self.state.borrow())?;
        operation(&state)
    }

    /// Runs `operation` on a copy and keeps the copy only when it succeeds and asks to.
    fn mutate_when<T>(
        &self,
        operation: impl FnOnce(&mut Value) -> Result<(T, bool), String>,
    ) -> Result<T, String> {
        let mut state = saved_app_state(&self.state.borrow())?;
        let (result, should_persist) = operation(&mut state)?;
        if should_persist {
            *self.state.borrow_mut() = state;
        }
        Ok(result)
    }

    fn mutate<T>(
        &self,
        operation: impl FnOnce(&mut Value) -> Result<T, String>,
    ) -> Result<T, String> {
        self.mutate_when(|state| operation(state).map(|result| (result, true)))
    }
}

impl Default for TestStore {
    fn default() -> Self {
        Self::new()
    }
}

pub fn save_snapshot(store: &TestStore, request: &SaveRequest) -> Result<Value, String> {
    let (state, outcome) = super::save::apply_save(&store.state.borrow(), request)?;
    *store.state.borrow_mut() = state;
    serde_json::to_value(outcome).map_err(|error| format!("Unable to encode save result: {error}"))
}

pub fn select(store: &TestStore, workspace_id: &str) -> Result<(), String> {
    store.mutate_when(|state| {
        let changed = super::select(state, workspace_id)?;
        Ok(((), changed))
    })
}

pub fn list(store: &TestStore) -> Result<WorkspaceCatalog, String> {
    store.read(|state| Ok(super::catalog::catalog(state)))
}

pub fn load(store: &TestStore, workspace_id: &str) -> Result<WorkspaceLoad, String> {
    store.read(|state| super::catalog::workspace_load(state, workspace_id))
}

pub fn snapshots(store: &TestStore) -> Result<Vec<WorkspaceSnapshotEntry>, String> {
    store.read(|state| Ok(super::catalog::usable_snapshots(state)))
}

pub fn create(
    store: &TestStore,
    request: &CreateRequest,
    default_settings: &Value,
) -> Result<WorkspaceCreated, String> {
    store.mutate(|state| super::create(state, request, default_settings))
}

pub fn rename(
    store: &TestStore,
    workspace_id: &str,
    name: &str,
) -> Result<WorkspaceCatalog, String> {
    store.mutate(|state| super::rename(state, workspace_id, name))
}

pub fn set_archived(
    store: &TestStore,
    workspace_id: &str,
    archived: bool,
) -> Result<WorkspaceCatalog, String> {
    store.mutate(|state| super::set_archived(state, workspace_id, archived))
}

pub fn delete(store: &TestStore, request: &DeleteRequest) -> Result<WorkspaceCatalog, String> {
    store.mutate(|state| super::delete(state, request))
}

pub fn transfer_books(
    store: &TestStore,
    request: &TransferRequest,
) -> Result<TransferResult, String> {
    store.mutate_when(|state| {
        let result = super::transfer_books(state, request)?;
        let should_persist = matches!(result.outcome, super::TransferOutcome::Moved(_));
        Ok((result, should_persist))
    })
}

pub fn set_session_completion(
    store: &TestStore,
    request: &CompletionRequest,
) -> Result<WorkspaceCatalog, String> {
    store.mutate(|state| super::set_session_completion(state, request))
}

/// Seeds the default workspace through the first-save path.
pub fn seed_default(store: &TestStore, snapshot: Value) {
    save_snapshot(store, &save_request(None, snapshot)).expect("expected first save");
}

pub fn create_named(store: &TestStore, name: &str) -> String {
    let request = CreateRequest {
        inherit_settings_from: None,
        name: name.to_string(),
    };
    create(store, &request, &json!({}))
        .expect("expected workspace creation")
        .workspace_id
}

/// Seeds the default workspace and a second workspace holding `target_snapshot`.
pub fn seed_two(store: &TestStore, source_snapshot: Value, target_snapshot: Value) -> String {
    seed_default(store, source_snapshot);
    let target_id = create_named(store, SECOND_WORKSPACE_NAME);
    save_snapshot(store, &save_request(Some(&target_id), target_snapshot))
        .expect("expected second workspace save");
    target_id
}

pub fn stored_state(store: &TestStore) -> Value {
    store.state.borrow().clone()
}

pub fn stored_entry(store: &TestStore, workspace_id: &str) -> Value {
    workspace_model::find_workspace(&stored_state(store), workspace_id)
        .cloned()
        .expect("expected stored workspace")
}

pub fn stored_snapshot(store: &TestStore, workspace_id: &str) -> Value {
    stored_entry(store, workspace_id)[KEY_SNAPSHOT].clone()
}

pub fn stored_revision(store: &TestStore, workspace_id: &str) -> u64 {
    workspace_model::revision(&stored_entry(store, workspace_id))
}

pub fn stored_needs_replan(store: &TestStore, workspace_id: &str) -> bool {
    workspace_model::needs_replan(&stored_entry(store, workspace_id))
}

pub fn stored_book(store: &TestStore, workspace_id: &str, book_id: &str) -> Option<Value> {
    stored_snapshot(store, workspace_id)["books"]
        .as_array()?
        .iter()
        .find(|book| book["book_id"] == book_id)
        .cloned()
}

/// Opens a workspace the way the renderer does: record the selection, then read it.
pub fn activate(store: &TestStore, workspace_id: &str) -> Result<WorkspaceLoad, String> {
    select(store, workspace_id)?;
    load(store, workspace_id)
}

//! Workspace operations over a host's library store: what a host is asked to save.
use serde_json::{json, Value};

use super::library::{save_snapshot, transfer_books};
use super::save::STALE_REVISION_PREFIX;
use super::test_support::{
    book, planner_snapshot, save_request, seed_two, stored_state, transfer_request,
};
use super::{SaveRequest, TransferOutcome};
use crate::host::memory::MemoryHost;
use crate::host::LibraryStore;
use crate::sync::base::SyncBase;
use crate::workspace_model::DEFAULT_WORKSPACE_ID;

const FIRST_REVISION: u64 = 1;
const WARNING: &str = "SQLite save succeeded but JSON compatibility write failed: disk full";

/// A store whose saves succeed with a warning, as desktop reports a failed JSON copy.
#[derive(Default)]
struct WarningStore {
    memory: MemoryHost,
}

impl LibraryStore for WarningStore {
    fn load_state(&self) -> Result<Value, String> {
        self.memory.load_state()
    }

    fn save_state(&self, state: &Value) -> Result<Value, String> {
        self.memory.save_state(state)?;
        Ok(json!({"ok": true, "warningMessage": WARNING}))
    }

    fn keep_before_sync(&self, state: &Value) -> Result<(), String> {
        self.memory.keep_before_sync(state)
    }

    fn load_sync_base(&self) -> Result<Option<SyncBase>, String> {
        self.memory.load_sync_base()
    }

    fn save_sync_base(&self, base: &SyncBase) -> Result<(), String> {
        self.memory.save_sync_base(base)
    }

    fn remove_sync_base(&self) -> Result<(), String> {
        self.memory.remove_sync_base()
    }
}

#[test]
fn workspace_save_rejects_stale_revision() {
    let host = MemoryHost::default();
    save_snapshot(&host, &save_request(None, planner_snapshot(vec![]))).expect("first save");
    let request = SaveRequest {
        expected_revision: Some(FIRST_REVISION),
        ..save_request(
            Some(DEFAULT_WORKSPACE_ID),
            planner_snapshot(vec![book("book-a", "Dune")]),
        )
    };
    save_snapshot(&host, &request).expect("expected the first revisioned save");
    let saved = stored_state(&host);

    let error = save_snapshot(&host, &request).expect_err("expected stale reject");

    assert!(error.starts_with(STALE_REVISION_PREFIX));
    assert_eq!(stored_state(&host), saved);
}

#[test]
fn save_reports_the_hosts_warning() {
    let store = WarningStore::default();

    let payload =
        save_snapshot(&store, &save_request(None, planner_snapshot(vec![]))).expect("save");

    assert_eq!(payload["ok"], true);
    assert_eq!(payload["revision"], FIRST_REVISION);
    assert_eq!(payload["warningMessage"], WARNING);
}

#[test]
fn transfer_conflict_saves_nothing() {
    let host = MemoryHost::default();
    let mut blocked = book("book-b", "Emma");
    blocked["blocked_by"] = json!("book-a");
    let source = planner_snapshot(vec![book("book-a", "Dune"), blocked]);
    let target_id = seed_two(&host, source, planner_snapshot(vec![]));
    let before = stored_state(&host);

    let result = transfer_books(&host, &transfer_request(&target_id, &["book-a"]))
        .expect("expected conflict outcome");

    assert!(matches!(result.outcome, TransferOutcome::Conflict { .. }));
    assert_eq!(stored_state(&host), before);
}

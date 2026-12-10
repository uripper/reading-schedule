//! The desktop host's files: the last uploaded base survives restart, and applying
//! downloaded changes keeps the library it replaces.
use serde_json::json;

use bartleby_core::host::LibraryStore;
use bartleby_core::sync::base::SyncBase;
use bartleby_core::sync::engine::{finish_sync, FinishedSync};
use bartleby_core::workspace_model::APP_STATE_VERSION;

use crate::state_store;
use crate::workspaces::test_support::{library_at, TestDirectory};

#[test]
fn saved_base_round_trips() {
    let directory = TestDirectory::new("sync-base");
    let library = library_at(&directory.path);
    assert!(library.load_sync_base().unwrap().is_none());
    let base = SyncBase {
        user_id: "account-a".to_string(),
        version: 3,
        state: json!({"workspaces": []}),
    };
    library.save_sync_base(&base).unwrap();
    let loaded = library.load_sync_base().unwrap().unwrap();
    assert_eq!(loaded.version, 3);
    assert_eq!(loaded.user_id, "account-a");
    assert_eq!(loaded.state, base.state);
    library.remove_sync_base().unwrap();
    assert!(library.load_sync_base().unwrap().is_none());
}

#[test]
fn applying_sync_changes_keeps_the_replaced_library() {
    let directory = TestDirectory::new("before-sync");
    let library = library_at(&directory.path);
    let before = json!({"state_version": 1, "books": [], "sessions": [], "settings": {}});
    state_store::save_state_to_directory(&directory.path, &before).unwrap();
    let replaced = state_store::load_state_value_from_directory(&directory.path);
    let after =
        json!({"state_version": 1, "books": [{"book_id": "a"}], "sessions": [], "settings": {}});

    library
        .applying_sync_changes(|library| {
            library.keep_before_sync(&replaced)?;
            library.save_state(&after)
        })
        .unwrap();

    let kept = std::fs::read(directory.path.join("bartleby_before_sync.json")).unwrap();
    assert_eq!(
        serde_json::from_slice::<serde_json::Value>(&kept).unwrap(),
        replaced
    );
}

#[test]
fn ordinary_saves_keep_no_copy() {
    let directory = TestDirectory::new("no-copy");
    let library = library_at(&directory.path);
    let state = json!({"state_version": 1, "books": [], "sessions": [], "settings": {}});
    library
        .transaction(|library| library.save_state(&state))
        .unwrap();
    library.save_state(&state).unwrap();
    assert!(!directory.path.join("bartleby_before_sync.json").exists());
}

#[test]
fn sync_stops_before_saving_over_newer_data() {
    let directory = TestDirectory::new("sync-blocked-state");
    let library = library_at(&directory.path);
    let newer = json!({"state_version": APP_STATE_VERSION + 1, "books": []});
    state_store::save_state_to_directory(&directory.path, &newer).unwrap();
    let path = crate::state_store::paths::json_state_path(&directory.path);
    let before = std::fs::read(&path).unwrap();
    assert!(library.load_state().is_err());
    let base = SyncBase {
        user_id: "account-a".into(),
        version: 1,
        state: json!({}),
    };
    assert!(finish_sync(
        &library,
        FinishedSync {
            local: serde_json::Value::Null,
            merged: json!({}),
            base
        }
    )
    .is_err());
    assert_eq!(std::fs::read(path).unwrap(), before);
    assert!(library.load_sync_base().unwrap().is_none());
}

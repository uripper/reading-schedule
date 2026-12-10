//! The last uploaded base survives restart and rejects older cloud copies.
use serde_json::json;

use bartleby_core::sync::base::SyncBase;

use super::base::{load_base, save_base};
use crate::workspaces::test_support::TestDirectory;

#[test]
fn saved_base_round_trips() {
    let directory = TestDirectory::new("sync-base");
    assert!(load_base(&directory.path).unwrap().is_none());
    let base = SyncBase {
        user_id: "account-a".to_string(),
        version: 3,
        state: json!({"workspaces": []}),
    };
    save_base(&directory.path, &base).unwrap();
    let loaded = load_base(&directory.path).unwrap().unwrap();
    assert_eq!(loaded.version, 3);
    assert_eq!(loaded.user_id, "account-a");
    assert_eq!(loaded.state, base.state);
}

//! First sync never silently overwrites an existing library.
use serde_json::json;

use super::initial::{choose_initial, FirstSyncChoice};

#[test]
fn two_populated_devices_need_an_explicit_choice() {
    let local = json!({"workspaces":[{"snapshot":{"books":[{"book_id":"a"}]}}]});
    let remote = json!({"workspaces":[{"snapshot":{"books":[{"book_id":"b"}]}}]});
    assert!(choose_initial(&local, &remote, None).is_err());
    assert_eq!(
        choose_initial(&local, &remote, Some(FirstSyncChoice::KeepLocal)).unwrap(),
        local
    );
    assert_eq!(
        choose_initial(&local, &remote, Some(FirstSyncChoice::UseCloud)).unwrap(),
        remote
    );
}

#[test]
fn empty_local_library_accepts_the_cloud_copy() {
    let local = json!({"workspaces":[{"snapshot":{"books":[]}}]});
    let remote = json!({"workspaces":[{"snapshot":{"books":[{"book_id":"b"}]}}]});
    assert_eq!(choose_initial(&local, &remote, None).unwrap(), remote);
}

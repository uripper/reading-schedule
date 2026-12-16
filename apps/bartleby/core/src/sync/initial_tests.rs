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

/// Bartleby no longer ships starter books, so a library holding the old ones is a real library.
#[test]
fn former_starter_books_need_an_explicit_choice() {
    let local = json!({"workspaces":[{"snapshot":{"books":[
        {"book_id":"sample-001","title":"Ulysses","progress_percent":0}
    ]}}]});
    let remote = json!({"workspaces":[{"snapshot":{"books":[{"book_id":"b"}]}}]});
    assert!(choose_initial(&local, &remote, None).is_err());
    assert_eq!(
        choose_initial(&remote, &local, Some(FirstSyncChoice::UseCloud)),
        Ok(local)
    );
}

#[test]
fn sessions_or_completions_alone_count_as_a_library() {
    let remote = json!({"workspaces":[{"snapshot":{"books":[{"book_id":"b"}]}}]});
    let session = json!({"workspaces":[{"snapshot":{"books":[],"sessions":[{"id":"s"}]}}]});
    assert!(choose_initial(&session, &remote, None).is_err());
    let completed =
        json!({"workspaces":[{"snapshot":{"books":[],"schedule_completions":{"row":true}}}]});
    assert!(choose_initial(&completed, &remote, None).is_err());
}

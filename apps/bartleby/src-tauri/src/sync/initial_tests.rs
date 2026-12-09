//! First sync never silently overwrites an existing library.
use serde_json::{json, Value};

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

fn examples() -> Value {
    let books = bartleby_planner::sample_payload().unwrap()["books"].clone();
    json!({"workspaces":[{"snapshot":{"books": books}}]})
}

#[test]
fn untouched_examples_give_way_to_the_cloud_library() {
    let remote = json!({"workspaces":[{"snapshot":{"books":[{"book_id":"b"}]}}]});
    assert_eq!(choose_initial(&examples(), &remote, None), Ok(remote));
}

#[test]
fn untouched_examples_in_the_cloud_give_way_to_this_device() {
    let local = json!({"workspaces":[{"snapshot":{"books":[{"book_id":"b"}]}}]});
    assert_eq!(choose_initial(&local, &examples(), None), Ok(local));
}

#[test]
fn saving_examples_with_extra_fields_does_not_count_as_using_them() {
    let mut local = examples();
    let book = &mut local["workspaces"][0]["snapshot"]["books"][0];
    book["shelf"] = json!("");
    book.as_object_mut().unwrap().remove("total_pages");
    let remote = json!({"workspaces":[{"snapshot":{"books":[{"book_id":"b"}]}}]});
    assert_eq!(choose_initial(&local, &remote, None), Ok(remote));
}

#[test]
fn examples_with_reading_progress_need_an_explicit_choice() {
    let remote = json!({"workspaces":[{"snapshot":{"books":[{"book_id":"b"}]}}]});
    let mut progress = examples();
    progress["workspaces"][0]["snapshot"]["books"][0]["progress_percent"] = json!(40);
    assert!(choose_initial(&progress, &remote, None).is_err());
    let mut session = examples();
    session["workspaces"][0]["snapshot"]["sessions"] = json!([{"id": "s"}]);
    assert!(choose_initial(&session, &remote, None).is_err());
    let mut completed = examples();
    completed["workspaces"][0]["snapshot"]["schedule_completions"] = json!({"row": true});
    assert!(choose_initial(&completed, &remote, None).is_err());
}

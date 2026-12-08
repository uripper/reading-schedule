//! Public merge behavior exercised through complete application snapshots.
use serde_json::{json, Value};

use super::{merge::merge_states, portable::cloud_state};

fn state(books: Vec<Value>) -> Value {
    json!({
        "state_version": 2,
        "active_workspace_id": "home",
        "app_preferences": {"dailyGoalMinutes": 30},
        "feature_flags": {},
        "workspaces": [{
            "id": "home", "name": "Home", "archived": false,
            "created_at": "2026-01-01T00:00:00Z", "revision": 1,
            "snapshot": {"books": books, "settings": {}, "sessions": [],
                "schedule_completions": {}, "blocked_day_books": {}, "last_result": null}
        }]
    })
}

fn book(id: &str) -> Value {
    json!({"book_id": id, "title": "Book", "status": "to_read",
        "progress_percent": 0, "cover_local_path": "/local/cover.jpg"})
}

#[test]
fn independent_book_edits_and_additions_survive() {
    let base = state(vec![book("a")]);
    let mut local = base.clone();
    local["workspaces"][0]["snapshot"]["books"][0]["title"] = json!("Local title");
    let mut remote = base.clone();
    remote["workspaces"][0]["snapshot"]["books"][0]["status"] = json!("in_progress");
    remote["workspaces"][0]["snapshot"]["books"]
        .as_array_mut()
        .unwrap()
        .push(book("b"));

    let merged = merge_states(&base, &local, &remote).unwrap();
    let books = merged["workspaces"][0]["snapshot"]["books"]
        .as_array()
        .unwrap();
    assert_eq!(books.len(), 2);
    assert_eq!(books[0]["title"], "Local title");
    assert_eq!(books[0]["status"], "in_progress");
    assert_eq!(books[0]["cover_local_path"], "/local/cover.jpg");
}

#[test]
fn newer_progress_wins_as_one_group() {
    let mut base = state(vec![book("a")]);
    base["workspaces"][0]["snapshot"]["books"][0]["progress_updated_at"] =
        json!("2026-01-01T00:00:00Z");
    let mut local = base.clone();
    local["workspaces"][0]["snapshot"]["books"][0]["progress_percent"] = json!(40);
    local["workspaces"][0]["snapshot"]["books"][0]["progress_updated_at"] =
        json!("2026-01-03T00:00:00Z");
    let mut remote = base.clone();
    remote["workspaces"][0]["snapshot"]["books"][0]["progress_percent"] = json!(80);
    remote["workspaces"][0]["snapshot"]["books"][0]["status"] = json!("read");
    remote["workspaces"][0]["snapshot"]["books"][0]["progress_updated_at"] =
        json!("2026-01-02T00:00:00Z");

    let merged = merge_states(&base, &local, &remote).unwrap();
    let result = &merged["workspaces"][0]["snapshot"]["books"][0];
    assert_eq!(result["progress_percent"], 40);
    assert_eq!(result["status"], "to_read");
    assert_eq!(result["progress_updated_at"], "2026-01-03T00:00:00Z");
}

#[test]
fn edited_book_survives_deletion_on_other_device() {
    let base = state(vec![book("a")]);
    let mut local = base.clone();
    local["workspaces"][0]["snapshot"]["books"] = json!([]);
    let mut remote = base.clone();
    remote["workspaces"][0]["snapshot"]["books"][0]["title"] = json!("Edited");
    let merged = merge_states(&base, &local, &remote).unwrap();
    assert_eq!(
        merged["workspaces"][0]["snapshot"]["books"][0]["title"],
        "Edited"
    );
}

#[test]
fn device_only_fields_stay_local() {
    let base = state(vec![book("a")]);
    let mut remote = base.clone();
    remote["active_workspace_id"] = json!("other");
    remote["workspaces"][0]["snapshot"]["books"][0]["cover_local_path"] =
        json!("/remote/cover.jpg");
    let merged = merge_states(&base, &base, &remote).unwrap();
    assert_eq!(merged["active_workspace_id"], "home");
    assert_eq!(
        merged["workspaces"][0]["snapshot"]["books"][0]["cover_local_path"],
        "/local/cover.jpg"
    );
}

#[test]
fn concurrent_schedule_rows_are_kept_and_workspace_replans() {
    let mut base = state(vec![book("a")]);
    base["workspaces"][0]["snapshot"]["last_result"] = json!({"schedule": []});
    let mut local = base.clone();
    local["workspaces"][0]["snapshot"]["last_result"]["schedule"] =
        json!([{"date": "2026-01-01", "session_index": 0, "book_id": "a"}]);
    let mut remote = base.clone();
    remote["workspaces"][0]["snapshot"]["last_result"]["schedule"] =
        json!([{"date": "2026-01-02", "session_index": 0, "book_id": "a"}]);

    let merged = merge_states(&base, &local, &remote).unwrap();
    assert_eq!(
        merged["workspaces"][0]["snapshot"]["last_result"]["schedule"]
            .as_array()
            .unwrap()
            .len(),
        2
    );
    assert_eq!(merged["workspaces"][0]["needs_replan"], true);
    assert_eq!(merged["workspaces"][0]["revision"], 2);
}

#[test]
fn independent_completion_keys_survive() {
    let base = state(vec![book("a")]);
    let mut local = base.clone();
    local["workspaces"][0]["snapshot"]["schedule_completions"]["day-a"] = json!(true);
    let mut remote = base.clone();
    remote["workspaces"][0]["snapshot"]["schedule_completions"]["day-b"] = json!(true);
    let merged = merge_states(&base, &local, &remote).unwrap();
    assert_eq!(
        merged["workspaces"][0]["snapshot"]["schedule_completions"],
        json!({"day-a": true, "day-b": true})
    );
}

#[test]
fn remote_only_book_does_not_import_another_devices_cover_path() {
    let base = state(vec![]);
    let local = base.clone();
    let remote = state(vec![book("remote")]);
    let merged = merge_states(&base, &local, &remote).unwrap();
    assert_eq!(
        merged["workspaces"][0]["snapshot"]["books"][0]["cover_local_path"],
        ""
    );
}

#[test]
fn moving_a_book_and_editing_it_elsewhere_keeps_one_merged_copy() {
    let mut base = state(vec![book("a")]);
    let mut club = base["workspaces"][0].clone();
    club["id"] = json!("club");
    club["name"] = json!("Book Club");
    club["snapshot"]["books"] = json!([]);
    base["workspaces"].as_array_mut().unwrap().push(club);
    let mut local = base.clone();
    local["workspaces"][0]["snapshot"]["books"] = json!([]);
    local["workspaces"][1]["snapshot"]["books"] = json!([book("a")]);
    let mut remote = base.clone();
    remote["workspaces"][0]["snapshot"]["books"][0]["title"] = json!("Edited on phone");

    let merged = merge_states(&base, &local, &remote).unwrap();
    let home = merged["workspaces"]
        .as_array()
        .unwrap()
        .iter()
        .find(|entry| entry["id"] == "home")
        .unwrap();
    let club = merged["workspaces"]
        .as_array()
        .unwrap()
        .iter()
        .find(|entry| entry["id"] == "club")
        .unwrap();
    assert_eq!(home["snapshot"]["books"], json!([]));
    assert_eq!(club["snapshot"]["books"].as_array().unwrap().len(), 1);
    assert_eq!(club["snapshot"]["books"][0]["title"], "Edited on phone");
}

#[test]
fn syncing_an_unchanged_library_changes_nothing() {
    let mut local = state(vec![book("b"), book("a")]);
    local["workspaces"][0]["snapshot"]["sessions"] =
        json!([{"id": "y", "minutes": 5}, {"id": "x", "minutes": 9}]);
    let cloud = cloud_state(&local);
    let merged = merge_states(&cloud, &local, &cloud).unwrap();
    assert_eq!(merged, local);
}

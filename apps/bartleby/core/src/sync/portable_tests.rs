//! Only device-neutral reading data may be uploaded.
use serde_json::json;

use super::portable::{cloud_state, restore_local_fields};

#[test]
fn strips_local_paths_and_kobo_preferences() {
    let state = json!({
        "active_workspace_id": "home",
        "app_preferences": {"dailyGoalMinutes": 30, "koboDatabasePath": "/private/kobo.sqlite", "koboSyncEnabled": true, "koboIgnoredContentIds": ["secret-id"]},
        "workspaces": [{"snapshot": {"books": [{"book_id": "a", "cover_local_path": "/private/cover.jpg", "cover_url": "https://example.com/cover.jpg"}]}}]
    });
    let portable = cloud_state(&state);
    assert!(portable["app_preferences"]
        .get("koboDatabasePath")
        .is_none());
    assert!(portable["app_preferences"].get("koboSyncEnabled").is_none());
    assert!(portable["app_preferences"]
        .get("koboIgnoredContentIds")
        .is_none());
    assert_eq!(
        portable["workspaces"][0]["snapshot"]["books"][0]["cover_local_path"],
        ""
    );
    assert_eq!(
        portable["workspaces"][0]["snapshot"]["books"][0]["cover_url"],
        "https://example.com/cover.jpg"
    );
}

#[test]
fn device_revision_and_active_workspace_do_not_drive_cloud_updates() {
    let first = json!({"active_workspace_id":"a","workspaces":[{"id":"a","revision":4},{"id":"b","revision":8}]});
    let second = json!({"active_workspace_id":"b","workspaces":[{"id":"a","revision":9},{"id":"b","revision":2}]});
    assert_eq!(cloud_state(&first), cloud_state(&second));
}

#[test]
fn cloud_selects_a_usable_workspace() {
    let state = json!({"active_workspace_id":"z","workspaces":[{"id":"a","archived":true},{"id":"z","archived":false}]});
    assert_eq!(cloud_state(&state)["active_workspace_id"], "z");
}

fn ordered(books: [&str; 2], sessions: [&str; 2]) -> serde_json::Value {
    json!({
        "active_workspace_id": "home",
        "app_preferences": {},
        "workspaces": [{"id": "home", "revision": 3, "snapshot": {
            "books": books.map(|id| json!({"book_id": id, "cover_local_path": ""})),
            "sessions": sessions.map(|id| json!({"id": id})),
            "last_result": {"schedule": []}
        }}]
    })
}

#[test]
fn record_order_does_not_drive_cloud_updates() {
    assert_eq!(
        cloud_state(&ordered(["a", "b"], ["x", "y"])),
        cloud_state(&ordered(["b", "a"], ["y", "x"]))
    );
}

#[test]
fn an_unchanged_library_keeps_this_devices_order() {
    let local = ordered(["b", "a"], ["y", "x"]);
    let mut merged = cloud_state(&local);
    restore_local_fields(&mut merged, &local);
    assert_eq!(merged, local);
}

#[test]
fn a_record_from_another_device_follows_the_local_ones() {
    let local = ordered(["c", "b"], ["y", "x"]);
    let mut merged = cloud_state(&local);
    merged["workspaces"][0]["snapshot"]["sessions"]
        .as_array_mut()
        .unwrap()
        .insert(0, json!({"id": "a"}));
    restore_local_fields(&mut merged, &local);
    assert_eq!(
        merged["workspaces"][0]["snapshot"]["sessions"],
        json!([{"id": "y"}, {"id": "x"}, {"id": "a"}])
    );
}

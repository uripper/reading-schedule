//! Only device-neutral reading data may be encrypted for upload.
use serde_json::json;

use super::portable::cloud_state;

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

//! Removes device-only data from snapshots before they are uploaded.
use std::collections::HashMap;

use serde_json::Value;

use bartleby_core::workspace_model;

use super::record_order::{restore_order, sort_records};

const LOCAL_PREFERENCES: &[&str] = &[
    "koboDatabasePath",
    "koboIgnoredContentIds",
    "koboSyncEnabled",
];

/// Returns the syncable view of a complete application state.
pub fn cloud_state(state: &Value) -> Value {
    let mut portable = state.clone();
    sort_records(&mut portable);
    normalize_device_fields(&mut portable);
    remove_local_preferences(&mut portable);
    workspace_model::for_each_snapshot_mut(&mut portable, clear_cover_paths);
    portable
}

fn normalize_device_fields(state: &mut Value) {
    let Some(workspaces) = state.get_mut("workspaces").and_then(Value::as_array_mut) else {
        return;
    };
    for workspace in workspaces.iter_mut() {
        workspace["revision"] = Value::from(0);
    }
    let first = workspaces
        .iter()
        .filter(|entry| !workspace_model::is_archived(entry))
        .filter_map(|entry| entry["id"].as_str())
        .min()
        .unwrap_or_default()
        .to_string();
    state["active_workspace_id"] = Value::String(first);
}

/// Restores fields that belong to this device after reconciling cloud data.
pub fn restore_local_fields(merged: &mut Value, local: &Value) {
    merged["active_workspace_id"] = local["active_workspace_id"].clone();
    restore_local_preferences(merged, local);
    let paths = local_cover_paths(local);
    workspace_model::for_each_snapshot_mut(merged, |snapshot| {
        restore_cover_paths(snapshot, &paths)
    });
    restore_order(merged, local);
    restore_revisions(merged, local);
}

fn restore_revisions(merged: &mut Value, local: &Value) {
    let Some(workspaces) = merged.get_mut("workspaces").and_then(Value::as_array_mut) else {
        return;
    };
    for workspace in workspaces {
        restore_revision(workspace, local);
    }
}

fn restore_revision(workspace: &mut Value, local: &Value) {
    let Some(id) = workspace["id"].as_str() else {
        return;
    };
    let Some(existing) = bartleby_core::workspace_model::find_workspace(local, id) else {
        return;
    };
    let next = bartleby_core::workspace_model::revision(existing)
        + u64::from(workspace["snapshot"] != existing["snapshot"]);
    workspace["revision"] = Value::from(next);
}

fn restore_local_preferences(merged: &mut Value, local: &Value) {
    for field in LOCAL_PREFERENCES {
        restore_preference(merged, local, field);
    }
}

fn restore_preference(merged: &mut Value, local: &Value, field: &str) {
    let local_value = local["app_preferences"].get(field);
    let preferences = &mut merged["app_preferences"];
    if let Some(value) = local_value {
        preferences[field] = value.clone();
    } else if let Some(object) = preferences.as_object_mut() {
        object.remove(field);
    }
}

fn local_cover_paths(state: &Value) -> HashMap<String, String> {
    workspace_model::snapshots(state)
        .into_iter()
        .filter_map(|snapshot| snapshot.get("books").and_then(Value::as_array))
        .flatten()
        .filter_map(|book| {
            Some((
                book["book_id"].as_str()?.to_string(),
                book["cover_local_path"].as_str()?.to_string(),
            ))
        })
        .collect()
}

fn restore_cover_paths(snapshot: &mut Value, paths: &HashMap<String, String>) -> bool {
    let Some(books) = snapshot.get_mut("books").and_then(Value::as_array_mut) else {
        return false;
    };
    for book in books {
        let path = book["book_id"]
            .as_str()
            .and_then(|id| paths.get(id))
            .cloned()
            .unwrap_or_default();
        book["cover_local_path"] = Value::String(path);
    }
    true
}

fn remove_local_preferences(state: &mut Value) {
    let Some(preferences) = state
        .get_mut("app_preferences")
        .and_then(Value::as_object_mut)
    else {
        return;
    };
    for field in LOCAL_PREFERENCES {
        preferences.remove(*field);
    }
}

fn clear_cover_paths(snapshot: &mut Value) -> bool {
    let Some(books) = snapshot.get_mut("books").and_then(Value::as_array_mut) else {
        return false;
    };
    for book in books {
        book["cover_local_path"] = Value::String(String::new());
    }
    true
}

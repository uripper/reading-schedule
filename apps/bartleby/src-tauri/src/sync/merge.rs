//! Three-way merge of complete application snapshots after downloading a vault.
mod book_placement;

use std::collections::{BTreeSet, HashMap};

use serde_json::{Map, Value};

use bartleby_core::workspace_model;

use super::portable::{cloud_state, restore_local_fields};

const PROGRESS_FIELDS: &[&str] = &[
    "progress_percent",
    "pages_read",
    "remaining_words",
    "status",
    "finished_at",
    "past_finishes",
    "progress_updated_at",
];

type Records<'a> = HashMap<String, &'a Value>;

#[derive(Clone, Copy)]
struct Versions<'a> {
    base: Option<&'a Value>,
    local: Option<&'a Value>,
    remote: Option<&'a Value>,
}

impl<'a> Versions<'a> {
    fn field(self, key: &str) -> Self {
        Self {
            base: self.base.and_then(|value| value.get(key)),
            local: self.local.and_then(|value| value.get(key)),
            remote: self.remote.and_then(|value| value.get(key)),
        }
    }
}

/// Merges two descendants of `base`; local device-only fields remain local.
pub fn merge_states(base: &Value, local: &Value, remote: &Value) -> Result<Value, String> {
    validate_sync_state(base)?;
    validate_sync_state(local)?;
    validate_sync_state(remote)?;
    let portable_base = cloud_state(base);
    let portable_local = cloud_state(local);
    let portable_remote = cloud_state(remote);
    let versions = Versions {
        base: Some(&portable_base),
        local: Some(&portable_local),
        remote: Some(&portable_remote),
    };
    let mut merged = merge_object(versions, "app")?;
    merged["workspaces"] = merge_records(versions.field("workspaces"), "id", "workspace")?;
    book_placement::reconcile_books(versions, &mut merged)?;
    restore_local_fields(&mut merged, local);
    workspace_model::validate_app_state(&merged)
}

fn validate_sync_state(state: &Value) -> Result<(), String> {
    if !workspace_model::is_app_state(state) {
        return Err("Sync needs a versioned application snapshot.".to_string());
    }
    if state["state_version"].as_i64() != Some(workspace_model::APP_STATE_VERSION) {
        return Err(
            "The vault uses a newer state version. Update Bartleby before syncing.".to_string(),
        );
    }
    workspace_model::validate_app_state(state).map(|_| ())
}

fn merge_value(versions: Versions<'_>, kind: &str) -> Result<Option<Value>, String> {
    if should_merge_objects(versions, kind) {
        return merge_object(versions, kind).map(Some);
    }
    if versions.local == versions.remote {
        return Ok(versions.local.cloned());
    }
    if versions.local == versions.base {
        return Ok(versions.remote.cloned());
    }
    if versions.remote == versions.base {
        return Ok(versions.local.cloned());
    }
    match (versions.local, versions.remote) {
        (None, Some(remote)) => Ok(Some(remote.clone())),
        (Some(local), None) => Ok(Some(local.clone())),
        _ => Ok(versions.remote.cloned()),
    }
}

fn should_merge_objects(versions: Versions<'_>, kind: &str) -> bool {
    let are_objects = versions.local.is_some_and(Value::is_object)
        && versions.remote.is_some_and(Value::is_object);
    are_objects
        && (matches!(kind, "app" | "workspace" | "snapshot" | "book")
            || (versions.local != versions.base && versions.remote != versions.base))
}

fn merge_object(versions: Versions<'_>, kind: &str) -> Result<Value, String> {
    let local = versions
        .local
        .and_then(Value::as_object)
        .ok_or("Local sync record is invalid.")?;
    let remote = versions
        .remote
        .and_then(Value::as_object)
        .ok_or("Cloud sync record is invalid.")?;
    let base = versions.base.and_then(Value::as_object);
    let keys: BTreeSet<&String> = local
        .keys()
        .chain(remote.keys())
        .chain(base.into_iter().flat_map(Map::keys))
        .collect();
    let mut result = Map::new();
    for key in keys {
        result
            .extend(merge_field(versions.field(key), kind, key)?.map(|value| (key.clone(), value)));
    }
    let mut merged = Value::Object(result);
    if kind == "book" {
        merge_progress(versions, &mut merged);
    }
    if kind == "workspace" {
        finish_workspace_merge(versions, &mut merged);
    }
    Ok(merged)
}

fn merge_field(versions: Versions<'_>, kind: &str, key: &str) -> Result<Option<Value>, String> {
    match (kind, key) {
        ("app", "workspaces") => Ok(versions.local.cloned()),
        ("snapshot", "books") => merge_records(versions, "book_id", "book").map(Some),
        ("snapshot", "sessions") => merge_records(versions, "id", "session").map(Some),
        ("snapshot", "last_result") => merge_value(versions, "plan"),
        ("plan", "schedule") => merge_records(versions, "__schedule", "schedule_row").map(Some),
        ("app", "active_workspace_id")
        | ("workspace", "revision" | "needs_replan")
        | ("book", "cover_local_path") => Ok(versions.local.cloned()),
        ("workspace", "snapshot") => merge_value(versions, "snapshot"),
        _ => merge_value(versions, kind),
    }
}

fn merge_records(versions: Versions<'_>, id_key: &str, kind: &str) -> Result<Value, String> {
    let empty = Value::Array(Vec::new());
    let base = record_map(versions.base.unwrap_or(&empty), id_key)?;
    let local = record_map(versions.local.unwrap_or(&empty), id_key)?;
    let remote = record_map(versions.remote.unwrap_or(&empty), id_key)?;
    let ids: BTreeSet<&String> = base
        .keys()
        .chain(local.keys())
        .chain(remote.keys())
        .collect();
    let mut merged = Vec::new();
    for id in ids {
        let record = Versions {
            base: base.get(id).copied(),
            local: local.get(id).copied(),
            remote: remote.get(id).copied(),
        };
        merged.extend(merge_value(record, kind)?);
    }
    Ok(Value::Array(merged))
}

fn record_map<'a>(value: &'a Value, id_key: &str) -> Result<Records<'a>, String> {
    let records = value.as_array().ok_or("Sync record list is invalid.")?;
    let mut by_id = HashMap::new();
    for record in records {
        insert_record(&mut by_id, record, id_key)?;
    }
    Ok(by_id)
}

fn insert_record<'a>(
    records: &mut Records<'a>,
    record: &'a Value,
    id_key: &str,
) -> Result<(), String> {
    let id = record_key(record, id_key)?;
    if records.insert(id.clone(), record).is_some() {
        return Err(format!("Sync has duplicate {id_key}: {id}."));
    }
    Ok(())
}

fn record_key(record: &Value, id_key: &str) -> Result<String, String> {
    if id_key == "__schedule" {
        return schedule_key(record);
    }
    record
        .get(id_key)
        .and_then(Value::as_str)
        .filter(|id| !id.is_empty())
        .map(str::to_string)
        .ok_or("Sync record is missing its id.".to_string())
}

fn schedule_key(row: &Value) -> Result<String, String> {
    let date = row["date"].as_str().ok_or("Schedule row has no date.")?;
    let index = row["session_index"]
        .as_u64()
        .ok_or("Schedule row has no session index.")?;
    let book_id = row["book_id"]
        .as_str()
        .ok_or("Schedule row has no book id.")?;
    Ok(format!("{date}/{index}/{book_id}"))
}

fn finish_workspace_merge(versions: Versions<'_>, merged: &mut Value) {
    if both_schedules_changed(versions) {
        merged["needs_replan"] = Value::Bool(true);
    }
    if versions.local != Some(merged) {
        workspace_model::bump_revision(merged);
    }
}

fn both_schedules_changed(versions: Versions<'_>) -> bool {
    let path = "/snapshot/last_result/schedule";
    let original = versions.base.and_then(|value| value.pointer(path));
    versions.local.and_then(|value| value.pointer(path)) != original
        && versions.remote.and_then(|value| value.pointer(path)) != original
}

fn merge_progress(versions: Versions<'_>, merged: &mut Value) {
    let Some(winner) = progress_winner(versions) else {
        return;
    };
    for field in PROGRESS_FIELDS {
        copy_field(merged, winner, field);
    }
}

fn progress_winner(versions: Versions<'_>) -> Option<&Value> {
    let local = versions.local?;
    let remote = versions.remote?;
    let local_changed = progress_changed(versions.base, local);
    let remote_changed = progress_changed(versions.base, remote);
    if local_changed && !remote_changed {
        return Some(local);
    }
    if remote_changed && !local_changed {
        return Some(remote);
    }
    let local_time = local["progress_updated_at"].as_str().unwrap_or_default();
    let remote_time = remote["progress_updated_at"].as_str().unwrap_or_default();
    if local_time > remote_time {
        Some(local)
    } else {
        Some(remote)
    }
}

fn progress_changed(base: Option<&Value>, state: &Value) -> bool {
    PROGRESS_FIELDS
        .iter()
        .any(|field| state.get(field) != base.and_then(|value| value.get(field)))
}

fn copy_field(target: &mut Value, source: &Value, key: &str) {
    if let Some(value) = source.get(key) {
        target[key] = value.clone();
    } else if let Some(object) = target.as_object_mut() {
        object.remove(key);
    }
}

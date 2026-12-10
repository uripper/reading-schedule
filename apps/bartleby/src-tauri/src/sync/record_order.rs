//! Record order belongs to each device, so it never counts as a synced change.
use std::collections::HashMap;

use serde_json::Value;

use bartleby_core::workspace_model;

struct RecordList {
    pointer: &'static str,
    key: fn(&Value) -> String,
}

const SNAPSHOT_LISTS: &[RecordList] = &[
    RecordList {
        pointer: "/snapshot/books",
        key: |book| text(book, "book_id"),
    },
    RecordList {
        pointer: "/snapshot/sessions",
        key: |session| text(session, "id"),
    },
    RecordList {
        pointer: "/snapshot/last_result/schedule",
        key: schedule_key,
    },
];

/// Puts every record list in the same order on every device.
pub fn sort_records(state: &mut Value) {
    let Some(workspaces) = workspace_model::workspaces_mut(state) else {
        return;
    };
    workspaces.sort_by_cached_key(|workspace| text(workspace, "id"));
    workspaces.iter_mut().for_each(sort_workspace);
}

/// Follows this device's order, with records it has not seen before at the end.
pub fn restore_order(merged: &mut Value, local: &Value) {
    let Some(workspaces) = workspace_model::workspaces_mut(merged) else {
        return;
    };
    follow(workspaces, &local["workspaces"], |entry| text(entry, "id"));
    for workspace in workspaces {
        restore_workspace(workspace, local);
    }
}

fn sort_workspace(workspace: &mut Value) {
    for list in SNAPSHOT_LISTS {
        records_mut(workspace, list).sort_by_cached_key(list.key);
    }
}

fn restore_workspace(workspace: &mut Value, local: &Value) {
    let Some(existing) = workspace_model::find_workspace(local, &text(workspace, "id")) else {
        return;
    };
    for list in SNAPSHOT_LISTS {
        let order = existing.pointer(list.pointer).unwrap_or(&Value::Null);
        follow(records_mut(workspace, list), order, list.key);
    }
}

fn records_mut<'a>(workspace: &'a mut Value, list: &RecordList) -> &'a mut [Value] {
    workspace
        .pointer_mut(list.pointer)
        .and_then(Value::as_array_mut)
        .map(Vec::as_mut_slice)
        .unwrap_or_default()
}

fn follow(records: &mut [Value], local: &Value, key: fn(&Value) -> String) {
    let positions: HashMap<String, usize> = local
        .as_array()
        .into_iter()
        .flatten()
        .enumerate()
        .map(|(index, record)| (key(record), index))
        .collect();
    records.sort_by_cached_key(|record| positions.get(&key(record)).copied().unwrap_or(usize::MAX));
}

fn text(record: &Value, field: &str) -> String {
    record[field].as_str().unwrap_or_default().to_string()
}

fn schedule_key(row: &Value) -> String {
    let index = row["session_index"].as_u64().unwrap_or_default();
    format!("{}/{index:06}/{}", text(row, "date"), text(row, "book_id"))
}

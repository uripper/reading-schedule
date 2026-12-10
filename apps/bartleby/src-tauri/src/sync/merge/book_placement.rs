//! Keeps one book per ID when an offline edit races a move between workspaces.
use std::collections::{BTreeSet, HashMap};

use serde_json::Value;

use bartleby_core::workspace_model;

use super::{merge_value, Versions};

struct PlacedBook<'a> {
    workspace_id: String,
    book: &'a Value,
}

type Placements<'a> = HashMap<String, PlacedBook<'a>>;

struct Replacement<'a> {
    book: Option<Value>,
    destination: Option<&'a str>,
}

pub(super) fn reconcile_books(versions: Versions<'_>, merged: &mut Value) -> Result<(), String> {
    let base_books = placements(versions.base.ok_or("Sync base is missing.")?)?;
    let local_books = placements(versions.local.ok_or("Local sync state is missing.")?)?;
    let remote_books = placements(versions.remote.ok_or("Cloud sync state is missing.")?)?;
    let ids: BTreeSet<&String> = base_books
        .keys()
        .chain(local_books.keys())
        .chain(remote_books.keys())
        .collect();
    let before = merged.clone();
    for id in ids {
        let versions = Versions {
            base: base_books.get(id).map(|placed| placed.book),
            local: local_books.get(id).map(|placed| placed.book),
            remote: remote_books.get(id).map(|placed| placed.book),
        };
        let book = merge_value(versions, "book")?;
        let destination = destination(
            base_books.get(id),
            local_books.get(id),
            remote_books.get(id),
        );
        replace_book(merged, id, Replacement { book, destination })?;
    }
    mark_changed_workspaces(&before, merged);
    Ok(())
}

fn placements(state: &Value) -> Result<Placements<'_>, String> {
    let mut by_id = HashMap::new();
    for workspace in workspace_model::workspaces(state) {
        add_workspace_books(workspace, &mut by_id)?;
    }
    Ok(by_id)
}

fn add_workspace_books<'a>(workspace: &'a Value, by_id: &mut Placements<'a>) -> Result<(), String> {
    let workspace_id =
        workspace_model::workspace_id(workspace).ok_or("Sync workspace has no id.")?;
    let books = workspace
        .pointer("/snapshot/books")
        .and_then(Value::as_array)
        .ok_or("Sync workspace has no book list.")?;
    for book in books {
        insert_book(by_id, workspace_id, book)?;
    }
    Ok(())
}

fn insert_book<'a>(
    by_id: &mut Placements<'a>,
    workspace_id: &str,
    book: &'a Value,
) -> Result<(), String> {
    let id = book["book_id"].as_str().ok_or("Sync book has no id.")?;
    let placed = PlacedBook {
        workspace_id: workspace_id.to_string(),
        book,
    };
    if by_id.insert(id.to_string(), placed).is_some() {
        return Err(format!("Sync snapshot contains the book {id} twice."));
    }
    Ok(())
}

fn destination<'a>(
    base: Option<&PlacedBook>,
    local: Option<&'a PlacedBook>,
    remote: Option<&'a PlacedBook>,
) -> Option<&'a str> {
    let base_id = base.map(|placed| placed.workspace_id.as_str());
    let local_id = local.map(|placed| placed.workspace_id.as_str());
    let remote_id = remote.map(|placed| placed.workspace_id.as_str());
    if local_id.is_none() {
        return remote_id;
    }
    if remote_id.is_none() {
        return local_id;
    }
    if local_id == base_id {
        return remote_id;
    }
    if remote_id == base_id {
        return local_id;
    }
    remote_id.or(local_id)
}

fn replace_book(merged: &mut Value, id: &str, placement: Replacement<'_>) -> Result<(), String> {
    let workspaces =
        workspace_model::workspaces_mut(merged).ok_or("Merged state has no workspaces.")?;
    for workspace in workspaces.iter_mut() {
        let books = workspace
            .pointer_mut("/snapshot/books")
            .and_then(Value::as_array_mut)
            .ok_or("Merged workspace has no book list.")?;
        books.retain(|candidate| candidate["book_id"] != id);
    }
    let Some(book) = placement.book else {
        return Ok(());
    };
    let target_id = placement
        .destination
        .ok_or("Merged book has no workspace.")?;
    let target = workspaces
        .iter_mut()
        .find(|entry| workspace_model::workspace_id(entry) == Some(target_id))
        .ok_or("A workspace containing a synced book was deleted.")?;
    let books = target
        .pointer_mut("/snapshot/books")
        .and_then(Value::as_array_mut)
        .ok_or("Merged workspace has no book list.")?;
    books.push(book);
    Ok(())
}

fn mark_changed_workspaces(before: &Value, merged: &mut Value) {
    for workspace in workspace_model::workspaces_mut(merged)
        .into_iter()
        .flatten()
    {
        mark_changed_workspace(before, workspace);
    }
}

fn mark_changed_workspace(before: &Value, workspace: &mut Value) {
    let Some(id) = workspace_model::workspace_id(workspace) else {
        return;
    };
    let old_books = workspace_model::find_workspace(before, id)
        .and_then(|entry| entry.pointer("/snapshot/books"));
    if old_books == workspace.pointer("/snapshot/books") {
        return;
    }
    workspace["needs_replan"] = Value::Bool(true);
    workspace_model::bump_revision(workspace);
}

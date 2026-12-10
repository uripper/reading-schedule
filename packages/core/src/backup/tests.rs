use std::io::Cursor;

use base64::{engine::general_purpose::STANDARD, Engine as _};
use image::{DynamicImage, ImageBuffer, ImageFormat, Rgb};
use serde_json::{json, Value};

use super::{export_library, import_library, STATE_ARCHIVE_FILE_PATH};
use crate::state::migrate_loaded_state;

const CREATED_AT: &str = "2026-12-09T00:00:00Z";
const FIXTURE_COVER_RGB: [u8; 3] = [24, 96, 140];
const NO_STATE_MESSAGE: &str = "Imported data archive did not contain planner_state.json.";
type CoverFile<'a> = (&'a str, &'a [u8]);

fn library_state(cover_local_path: &str) -> Value {
    json!({
        "books": [{ "book_id": "book-1", "cover_local_path": cover_local_path }],
        "settings": { "start_date": "2026-05-22" }
    })
}

fn migrated(state: &Value) -> Value {
    migrate_loaded_state(state)
        .expect("expected migration")
        .expect("expected migrated state")
        .migrated_state
}

fn png_cover_bytes() -> Vec<u8> {
    let image = DynamicImage::ImageRgb8(ImageBuffer::from_pixel(1, 1, Rgb(FIXTURE_COVER_RGB)));
    let mut bytes = Cursor::new(Vec::new());
    image
        .write_to(&mut bytes, ImageFormat::Png)
        .expect("expected png encoding");
    bytes.into_inner()
}

fn archive_json(state: &Value, cover_files: &[CoverFile<'_>]) -> String {
    let mut files = vec![json!({
        "path": STATE_ARCHIVE_FILE_PATH,
        "bytesBase64": STANDARD.encode(state.to_string()),
    })];
    for (path, bytes) in cover_files {
        files.push(json!({ "path": path, "bytesBase64": STANDARD.encode(bytes) }));
    }
    json!({
        "createdAt": CREATED_AT,
        "directories": ["covers"],
        "files": files,
        "formatVersion": 1,
    })
    .to_string()
}

fn first_cover_path(state: &Value) -> String {
    let snapshot = crate::workspace_model::snapshots(state)[0];
    snapshot["books"][0]["cover_local_path"]
        .as_str()
        .expect("expected cover path")
        .to_string()
}

#[test]
fn web_export_round_trips() {
    let state = migrated(&library_state("data:image/jpeg;base64,AAAA"));
    let export = export_library(&state, CREATED_AT).expect("expected export");
    let (imported, result) = import_library(&export.payload_json).expect("expected import");
    assert_eq!(imported, migrated(&state));
    assert_eq!(result.books_restored, 1);
    assert_eq!(result.files_restored, 1);
}

#[test]
fn web_export_holds_only_the_state_file() {
    let export = export_library(&library_state(""), CREATED_AT).expect("expected export");
    let payload: Value = serde_json::from_str(&export.payload_json).expect("expected json");
    let files = payload["files"].as_array().expect("expected files");
    assert_eq!(files.len(), 1);
    assert_eq!(files[0]["path"], STATE_ARCHIVE_FILE_PATH);
    assert_eq!(payload["createdAt"], CREATED_AT);
    assert!(export.file_name.ends_with(".json"));
}

#[test]
fn web_import_inlines_archive_covers() {
    let payload = archive_json(
        &library_state("/home/x/covers/a.png"),
        &[("covers/a.png", &png_cover_bytes())],
    );
    let (imported, _) = import_library(&payload).expect("expected import");
    assert!(first_cover_path(&imported).starts_with("data:image/"));
}

#[test]
fn web_import_clears_missing_cover() {
    let payload = archive_json(&library_state("/home/x/covers/a.png"), &[]);
    let (imported, _) = import_library(&payload).expect("expected import");
    assert_eq!(first_cover_path(&imported), "");
}

#[test]
fn web_import_clears_undecodable_cover() {
    let payload = archive_json(
        &library_state("/home/x/covers/a.png"),
        &[("covers/a.png", b"not an image")],
    );
    let (imported, _) = import_library(&payload).expect("expected import");
    assert_eq!(first_cover_path(&imported), "");
}

#[test]
fn web_import_inlines_covers_in_every_workspace() {
    let mut state = migrated(&library_state("/home/x/covers/a.png"));
    let mut second = crate::workspace_model::new_workspace_entry("workspace-two", "Two");
    second["snapshot"] = library_state("/other/a.png");
    crate::workspace_model::workspaces_mut(&mut state)
        .expect("expected workspaces")
        .push(second);
    let payload = archive_json(&state, &[("covers/a.png", &png_cover_bytes())]);
    let (imported, _) = import_library(&payload).expect("expected import");
    let covers: Vec<&str> = crate::workspace_model::snapshots(&imported)
        .into_iter()
        .map(|snapshot| {
            snapshot["books"][0]["cover_local_path"]
                .as_str()
                .unwrap_or("")
        })
        .collect();
    assert_eq!(covers.len(), 2);
    assert!(covers.iter().all(|cover| cover.starts_with("data:image/")));
}

#[test]
fn import_rejects_archive_without_state() {
    let payload = json!({
        "createdAt": CREATED_AT,
        "directories": [],
        "files": [],
        "formatVersion": 1,
    })
    .to_string();
    let error = import_library(&payload).expect_err("expected rejection");
    assert_eq!(error, NO_STATE_MESSAGE);
}

#[test]
fn import_rejects_state_without_books_or_settings() {
    let payload = archive_json(&json!({ "settings": {} }), &[]);
    let error = import_library(&payload).expect_err("expected rejection");
    assert_eq!(
        error,
        "Imported planner state is missing books or settings."
    );
}
#[test]
fn backup_file_name_uses_compact_utc_timestamp() {
    assert_eq!(
        super::backup_file_name("2026-12-09T23:45:06.123Z").unwrap(),
        "bartleby-backup-20261209-234506.json"
    );
}

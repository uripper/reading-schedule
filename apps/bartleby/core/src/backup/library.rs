use base64::{engine::general_purpose::STANDARD, Engine as _};
use chrono::{DateTime, Utc};
use serde_json::Value;

use super::counts::{active_workspace_counts, verify_imported_state};
use super::{
    parse_archive, AppDataArchive, AppDataArchiveFile, AppDataExport, AppDataImportResult,
    ARCHIVE_FORMAT_VERSION, STATE_ARCHIVE_FILE_PATH,
};
use crate::covers::{cover_data_url, shrink_cover};
use crate::state::{migrate_loaded_state, parse_state_value};
use crate::workspace_model;

const COVER_PATH_KEY: &str = "cover_local_path";
type ImportedLibrary = (Value, AppDataImportResult);

/// Builds the web backup: one archive file holding the whole library state, whose covers
/// are already data URLs.
pub fn export_library(state: &Value, created_at: &str) -> Result<AppDataExport, String> {
    let state_bytes = serde_json::to_vec_pretty(state)
        .map_err(|error| format!("Unable to encode exported state snapshot: {error}"))?;
    let archive = AppDataArchive {
        created_at: created_at.to_string(),
        directories: Vec::new(),
        files: vec![AppDataArchiveFile {
            bytes_base64: STANDARD.encode(state_bytes),
            path: STATE_ARCHIVE_FILE_PATH.to_string(),
        }],
        format_version: ARCHIVE_FORMAT_VERSION,
    };
    let payload_json = serde_json::to_string_pretty(&archive)
        .map_err(|error| format!("Unable to encode app data export: {error}"))?;
    Ok(AppDataExport {
        file_name: super::backup_file_name(created_at)?,
        payload_json,
    })
}

/// Reads a backup from either host into a migrated library state. Cover files in the
/// archive become data URLs; a cover with no usable archive file is cleared.
pub fn import_library(payload_json: &str) -> Result<ImportedLibrary, String> {
    let archive = parse_archive(payload_json)?;
    let state = migrated_archive_state(&archive)?;
    let state = workspace_model::map_snapshots(&state, |snapshot| {
        Ok(with_inlined_covers(snapshot, &archive))
    })?;
    verify_imported_state(&state)?;
    let counts = active_workspace_counts(&state);
    let result = AppDataImportResult {
        books_restored: counts.books_restored,
        completion_entries_restored: counts.completion_entries_restored,
        directories_restored: archive.directories.len(),
        files_restored: archive.files.len(),
        schedule_rows_restored: counts.schedule_rows_restored,
        sessions_restored: counts.sessions_restored,
    };
    Ok((state, result))
}

fn migrated_archive_state(archive: &AppDataArchive) -> Result<Value, String> {
    let state_file = archive
        .files
        .iter()
        .find(|file| file.path == STATE_ARCHIVE_FILE_PATH)
        .ok_or_else(|| {
            format!("Imported data archive did not contain {STATE_ARCHIVE_FILE_PATH}.")
        })?;
    let state_bytes = decoded_file(state_file)?;
    let state_json = String::from_utf8(state_bytes)
        .map_err(|error| format!("Archived state was not valid text: {error}"))?;
    let state = parse_state_value(&state_json)?;
    Ok(migrate_loaded_state(&state)?.map_or(state, |migration| migration.migrated_state))
}

fn decoded_file(file: &AppDataArchiveFile) -> Result<Vec<u8>, String> {
    STANDARD
        .decode(&file.bytes_base64)
        .map_err(|error| format!("Unable to decode archived file {}: {error}", file.path))
}

fn with_inlined_covers(snapshot: &Value, archive: &AppDataArchive) -> Value {
    let mut next_snapshot = snapshot.clone();
    let books = next_snapshot
        .get_mut("books")
        .and_then(Value::as_array_mut)
        .into_iter()
        .flatten();
    for book in books {
        inline_book_cover(book, archive);
    }
    next_snapshot
}

fn inline_book_cover(book: &mut Value, archive: &AppDataArchive) {
    let Some(cover_path) = book.get(COVER_PATH_KEY).and_then(Value::as_str) else {
        return;
    };
    if cover_path.is_empty() || cover_path.starts_with("data:") {
        return;
    }
    let inlined = archive_cover_data_url(archive, file_name(cover_path)).unwrap_or_default();
    book[COVER_PATH_KEY] = Value::String(inlined);
}

fn archive_cover_data_url(archive: &AppDataArchive, cover_file_name: &str) -> Option<String> {
    let file = archive.files.iter().find(|file| {
        file.path != STATE_ARCHIVE_FILE_PATH && file_name(&file.path) == cover_file_name
    })?;
    let shrunk = shrink_cover(&decoded_file(file).ok()?).ok()?;
    Some(cover_data_url(&shrunk))
}

/// Archive and cover paths come from any host, so both separators split.
fn file_name(path: &str) -> &str {
    path.rsplit(['/', '\\']).next().unwrap_or(path)
}

pub fn backup_file_name(created_at: &str) -> Result<String, String> {
    let timestamp = DateTime::parse_from_rfc3339(created_at)
        .map_err(|error| format!("Invalid backup timestamp: {error}"))?
        .with_timezone(&Utc);
    Ok(format!(
        "bartleby-backup-{}.json",
        timestamp.format("%Y%m%d-%H%M%S")
    ))
}

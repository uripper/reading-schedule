use serde::{Deserialize, Serialize};
use std::collections::HashSet;
use std::path::{Component, Path, PathBuf};

pub const ARCHIVE_FORMAT_VERSION: u8 = 1;
pub const STATE_ARCHIVE_FILE_PATH: &str = "planner_state.json";

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AppDataExport {
    pub file_name: String,
    pub payload_json: String,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AppDataImportResult {
    pub books_restored: usize,
    pub completion_entries_restored: usize,
    pub directories_restored: usize,
    pub files_restored: usize,
    pub schedule_rows_restored: usize,
    pub sessions_restored: usize,
}

#[derive(Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AppDataArchive {
    pub created_at: String,
    pub directories: Vec<String>,
    pub files: Vec<AppDataArchiveFile>,
    pub format_version: u8,
}

#[derive(Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AppDataArchiveFile {
    pub bytes_base64: String,
    pub path: String,
}

/// Parses an archive and rejects unsupported versions, unsafe or duplicate paths, and a
/// missing state file.
pub fn parse_archive(payload_json: &str) -> Result<AppDataArchive, String> {
    let archive = serde_json::from_str::<AppDataArchive>(payload_json)
        .map_err(|error| format!("Unable to parse data archive: {error}"))?;
    validate_archive(&archive)?;
    Ok(archive)
}

fn validate_archive(archive: &AppDataArchive) -> Result<(), String> {
    if archive.format_version != ARCHIVE_FORMAT_VERSION {
        return Err(format!(
            "Unsupported data archive format version: {}",
            archive.format_version
        ));
    }
    validate_unique_paths(archive.directories.iter().map(String::as_str))?;
    validate_unique_paths(archive.files.iter().map(|file| file.path.as_str()))?;
    if !archive
        .files
        .iter()
        .any(|file| file.path == STATE_ARCHIVE_FILE_PATH)
    {
        return Err(format!(
            "Imported data archive did not contain {STATE_ARCHIVE_FILE_PATH}."
        ));
    }
    Ok(())
}

fn validate_unique_paths<'a>(paths: impl Iterator<Item = &'a str>) -> Result<(), String> {
    let mut seen_paths = HashSet::new();
    for relative_path in paths {
        insert_unique_path(&mut seen_paths, relative_path)?;
    }
    Ok(())
}

fn insert_unique_path(
    seen_paths: &mut HashSet<PathBuf>,
    relative_path: &str,
) -> Result<(), String> {
    let normalized_path = archive_target_path(Path::new("."), relative_path)?;
    if !seen_paths.insert(normalized_path) {
        return Err(format!("Archive contains duplicate path: {relative_path}"));
    }
    Ok(())
}

/// Resolves an archive entry path under `root`, rejecting empty, absolute, and
/// parent-escaping paths.
pub fn archive_target_path(root: &Path, relative_path: &str) -> Result<PathBuf, String> {
    if relative_path.is_empty() {
        return Err("Archive entry path was empty.".to_string());
    }
    let path = Path::new(relative_path);
    if path.is_absolute() {
        return Err(format!("Archive entry path was absolute: {relative_path}"));
    }
    let mut target_path = PathBuf::from(root);
    for component in path.components() {
        match component {
            Component::Normal(segment) => target_path.push(segment),
            _ => return Err(format!("Archive entry path was invalid: {relative_path}")),
        }
    }
    Ok(target_path)
}

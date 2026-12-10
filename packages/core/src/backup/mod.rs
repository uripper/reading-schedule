//! Backup archive rules shared by the desktop app and the browser host.
//!
//! A backup is a JSON archive of base64 files. Desktop archives hold the planner state,
//! zoom settings, and one file per cover; web archives hold only `planner_state.json`
//! with covers inlined as data URLs. Both import on either host: the web inlines archive
//! cover files, and desktop leaves data-URL covers untouched.
mod archive;
mod counts;
mod library;
#[cfg(test)]
mod tests;

pub use archive::{
    archive_target_path, parse_archive, AppDataArchive, AppDataArchiveFile, AppDataExport,
    AppDataImportResult, ARCHIVE_FORMAT_VERSION, STATE_ARCHIVE_FILE_PATH,
};
pub use counts::{active_workspace_counts, verify_imported_state, ImportVerification};
pub use library::{backup_file_name, export_library, import_library};

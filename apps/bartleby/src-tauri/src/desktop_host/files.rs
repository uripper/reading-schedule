//! Files beside the library in the data directory: the last sync base, kept for
//! three-way merges and rollback checks, and the copy of this device's library made
//! before downloaded changes replace it.
use std::fs::{self, OpenOptions};
use std::io::Write;
use std::path::Path;

use bartleby_core::sync::base::SyncBase;
use serde_json::Value;
use uuid::Uuid;

const BASE_FILE: &str = "bartleby_sync_base.json";
const BEFORE_SYNC_FILE: &str = "bartleby_before_sync.json";
const MAX_BASE_BYTES: u64 = 10 * 1024 * 1024;

/// A damaged base fails closed instead of guessing which edits should win.
pub fn load_base(data_directory: &Path) -> Result<Option<SyncBase>, String> {
    let path = data_directory.join(BASE_FILE);
    let bytes = match fs::read(&path) {
        Ok(bytes) => bytes,
        Err(error) if error.kind() == std::io::ErrorKind::NotFound => return Ok(None),
        Err(error) => return Err(format!("Unable to read the last sync base: {error}")),
    };
    if bytes.len() as u64 > MAX_BASE_BYTES {
        return Err("Last sync base is too large. Restore it from a backup.".to_string());
    }
    let base: SyncBase = serde_json::from_slice(&bytes)
        .map_err(|_| "Last sync base is damaged. Restore it from a backup.".to_string())?;
    if base.version == 0 {
        return Err("Last sync base has an invalid version.".to_string());
    }
    Ok(Some(base))
}

/// Atomically records the new base after a successful sync.
pub fn save_base(data_directory: &Path, base: &SyncBase) -> Result<(), String> {
    fs::create_dir_all(data_directory)
        .map_err(|error| format!("Unable to create sync data directory: {error}"))?;
    let bytes = serde_json::to_vec(base).map_err(|_| "Unable to encode sync base.".to_string())?;
    if bytes.len() as u64 > MAX_BASE_BYTES {
        return Err("Sync base exceeds the size limit.".to_string());
    }
    let path = data_directory.join(BASE_FILE);
    let temporary = data_directory.join(format!("{BASE_FILE}.{}.tmp", Uuid::new_v4()));
    write_temporary(&temporary, &bytes)?;
    fs::rename(&temporary, &path).map_err(|error| format!("Unable to save sync base: {error}"))
}

/// Clears merge history after the corresponding cloud vault is deleted.
pub fn remove_base(data_directory: &Path) -> Result<(), String> {
    match fs::remove_file(data_directory.join(BASE_FILE)) {
        Ok(()) => Ok(()),
        Err(error) if error.kind() == std::io::ErrorKind::NotFound => Ok(()),
        Err(error) => Err(format!("Unable to remove last sync base: {error}")),
    }
}

/// Keeps the library this device had before downloaded changes replaced it.
pub fn keep_before_sync(data_directory: &Path, state: &Value) -> Result<(), String> {
    let bytes = serde_json::to_vec(state)
        .map_err(|_| "Unable to back up this device's library.".to_string())?;
    let path = data_directory.join(BEFORE_SYNC_FILE);
    let temporary = data_directory.join(format!("bartleby_before_sync.{}.tmp", Uuid::new_v4()));
    write_temporary(&temporary, &bytes)?;
    fs::rename(temporary, path).map_err(|_| "Unable to back up this device's library.".to_string())
}

fn write_temporary(path: &Path, bytes: &[u8]) -> Result<(), String> {
    let mut options = OpenOptions::new();
    options.write(true).create_new(true);
    #[cfg(unix)]
    {
        use std::os::unix::fs::OpenOptionsExt;
        options.mode(0o600);
    }
    let mut file = options
        .open(path)
        .map_err(|error| format!("Unable to create sync base: {error}"))?;
    file.write_all(bytes)
        .map_err(|error| format!("Unable to write sync base: {error}"))?;
    file.sync_all()
        .map_err(|error| format!("Unable to flush sync base: {error}"))
}

//! The desktop app's storage for the shared rules: the library in the app data
//! directory, the sync base beside it, and sign-in secrets in the operating system
//! keyring.
//!
//! Every library load and save holds the process-wide state write lock. Commands that
//! load, change, and save run inside `transaction`, which holds the lock for the whole
//! step so a sync applying downloaded changes cannot interleave with a renderer save.
mod files;
mod keyring;

use std::path::{Path, PathBuf};

use bartleby_core::host::{CredentialStore, Host, LibraryStore};
use bartleby_core::sync::auth_flow::{AuthAttempt, SignInCallback};
use bartleby_core::sync::base::SyncBase;
use bartleby_core::sync::session::StoredSession;
use serde_json::Value;
use tauri::AppHandle;

use crate::{app_paths, state_store};

/// How library writes are guarded within one command.
#[derive(Clone, Copy, Default)]
struct WriteAccess {
    holds_lock: bool,
    keeps_library_before_save: bool,
}

impl WriteAccess {
    fn in_transaction(self) -> Self {
        Self {
            holds_lock: true,
            ..self
        }
    }

    fn applying_sync_changes(self) -> Self {
        Self {
            holds_lock: true,
            keeps_library_before_save: true,
        }
    }
}

/// Takes the write lock unless the caller already holds it; the lock is not
/// reentrant, so a scope that holds it runs directly.
fn locked_unless_held<T>(
    holds_lock: bool,
    operation: impl FnOnce() -> Result<T, String>,
) -> Result<T, String> {
    if holds_lock {
        return operation();
    }
    state_store::with_state_write_lock(operation)
}

/// Runs `operation` on `scoped`, taking the write lock unless the caller holds it.
fn run_scoped<S, T>(
    caller_holds_lock: bool,
    scoped: S,
    operation: impl FnOnce(&S) -> Result<T, String>,
) -> Result<T, String> {
    locked_unless_held(caller_holds_lock, || operation(&scoped))
}

/// The library and sync base in one data directory.
pub struct DesktopLibrary {
    data_directory: PathBuf,
    access: WriteAccess,
}

impl DesktopLibrary {
    pub fn new(data_directory: PathBuf) -> Self {
        Self {
            data_directory,
            access: WriteAccess::default(),
        }
    }

    fn with_access(self, access: WriteAccess) -> Self {
        Self { access, ..self }
    }

    /// Runs a load-change-save step while holding the state write lock throughout.
    #[cfg(test)]
    pub fn transaction<T>(
        &self,
        operation: impl FnOnce(&Self) -> Result<T, String>,
    ) -> Result<T, String> {
        self.scoped(self.access.in_transaction(), operation)
    }

    /// Like `transaction`, and keeps the library being replaced in
    /// `bartleby_before_sync.json` before each save.
    #[cfg(test)]
    pub fn applying_sync_changes<T>(
        &self,
        operation: impl FnOnce(&Self) -> Result<T, String>,
    ) -> Result<T, String> {
        self.scoped(self.access.applying_sync_changes(), operation)
    }

    #[cfg(test)]
    fn scoped<T>(
        &self,
        access: WriteAccess,
        operation: impl FnOnce(&Self) -> Result<T, String>,
    ) -> Result<T, String> {
        let scoped = Self {
            data_directory: self.data_directory.clone(),
            access,
        };
        run_scoped(self.access.holds_lock, scoped, operation)
    }
}

fn load_library(data_directory: &Path, access: WriteAccess) -> Result<Value, String> {
    locked_unless_held(access.holds_lock, || {
        state_store::load_canonical_state_for_write(data_directory)
    })
}

fn save_library(
    data_directory: &Path,
    state: &Value,
    access: WriteAccess,
) -> Result<Value, String> {
    locked_unless_held(access.holds_lock, || {
        save_unlocked(data_directory, state, access)
    })
}

fn save_unlocked(
    data_directory: &Path,
    state: &Value,
    access: WriteAccess,
) -> Result<Value, String> {
    if access.keeps_library_before_save {
        keep_library_before_save(data_directory)?;
    }
    state_store::save_state_to_directory(data_directory, state)
}

fn keep_library_before_save(data_directory: &Path) -> Result<(), String> {
    let current = state_store::load_state_value_from_directory(data_directory);
    if current.is_null() {
        return Ok(());
    }
    files::keep_before_sync(data_directory, &current)
}

impl LibraryStore for DesktopLibrary {
    /// Refuses saved data that must not be replaced, so no write can overwrite it.
    fn load_state(&self) -> Result<Value, String> {
        load_library(&self.data_directory, self.access)
    }

    fn save_state(&self, state: &Value) -> Result<Value, String> {
        save_library(&self.data_directory, state, self.access)
    }

    fn load_sync_base(&self) -> Result<Option<SyncBase>, String> {
        files::load_base(&self.data_directory)
    }

    fn save_sync_base(&self, base: &SyncBase) -> Result<(), String> {
        files::save_base(&self.data_directory, base)
    }

    fn remove_sync_base(&self) -> Result<(), String> {
        files::remove_base(&self.data_directory)
    }
}

/// The running app: its data directory and keyring.
pub struct DesktopHost {
    app: AppHandle,
    access: WriteAccess,
}

impl DesktopHost {
    pub fn new(app: AppHandle) -> Self {
        Self {
            app,
            access: WriteAccess::default(),
        }
    }

    /// See `DesktopLibrary::transaction`.
    pub fn transaction<T>(
        &self,
        operation: impl FnOnce(&Self) -> Result<T, String>,
    ) -> Result<T, String> {
        self.scoped(self.access.in_transaction(), operation)
    }

    /// See `DesktopLibrary::applying_sync_changes`.
    pub fn applying_sync_changes<T>(
        &self,
        operation: impl FnOnce(&Self) -> Result<T, String>,
    ) -> Result<T, String> {
        self.scoped(self.access.applying_sync_changes(), operation)
    }

    fn scoped<T>(
        &self,
        access: WriteAccess,
        operation: impl FnOnce(&Self) -> Result<T, String>,
    ) -> Result<T, String> {
        let scoped = Self {
            app: self.app.clone(),
            access,
        };
        run_scoped(self.access.holds_lock, scoped, operation)
    }

    /// The data directory is resolved per call, so account commands that never touch
    /// the library cannot fail on it.
    fn library(&self) -> Result<DesktopLibrary, String> {
        let data_directory = app_paths::canonical_data_directory(&self.app)?;
        Ok(DesktopLibrary::new(data_directory).with_access(self.access))
    }
}

impl LibraryStore for DesktopHost {
    fn load_state(&self) -> Result<Value, String> {
        self.library()?.load_state()
    }

    fn save_state(&self, state: &Value) -> Result<Value, String> {
        self.library()?.save_state(state)
    }

    fn load_sync_base(&self) -> Result<Option<SyncBase>, String> {
        self.library()?.load_sync_base()
    }

    fn save_sync_base(&self, base: &SyncBase) -> Result<(), String> {
        self.library()?.save_sync_base(base)
    }

    fn remove_sync_base(&self) -> Result<(), String> {
        self.library()?.remove_sync_base()
    }
}

impl CredentialStore for DesktopHost {
    fn load_session(&self) -> Result<Option<StoredSession>, String> {
        keyring::load_session(&self.app)
    }

    fn save_session(&self, session: &StoredSession) -> Result<(), String> {
        keyring::save_session(&self.app, session)
    }

    fn load_auth_attempt(&self) -> Result<Option<AuthAttempt>, String> {
        keyring::load_auth_attempt(&self.app)
    }

    fn save_auth_attempt(&self, attempt: &AuthAttempt) -> Result<(), String> {
        keyring::save_auth_attempt(&self.app, attempt)
    }

    fn clear_auth_attempt(&self) -> Result<(), String> {
        keyring::clear_auth_attempt(&self.app)
    }

    fn clear(&self) -> Result<(), String> {
        keyring::clear_session(&self.app)
    }
}

impl Host for DesktopHost {
    fn sign_in_callback(&self) -> SignInCallback {
        SignInCallback::DESKTOP
    }
}

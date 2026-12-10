//! Coordinates account sign-in and one sync without exposing tokens to the renderer.
//!
//! Every step reaches storage through the host. Only one sync runs at a time, and
//! downloaded changes wait here until the renderer has saved its own edits; both are
//! per process on desktop and per worker on the web.
use std::sync::{
    atomic::{AtomicBool, Ordering},
    Mutex,
};

use serde::Serialize;
use serde_json::Value;

use super::auth::{EmailLinkRequest, SupabaseClient};
use super::auth_flow::{callback_code, AuthAttempt};
use super::base::SyncBase;
use super::initial::FirstSyncChoice;
use super::portable::cloud_state;
use super::reconcile::{check_base_account, local_update, resolve, ResolveContext, Resolved};
use super::session::{Session, StoredSession};
use super::snapshot::encode_snapshot;
use super::vault::VaultWrite;
use crate::host::{CredentialStore, Host, LibraryStore};

const NO_AUTH_ATTEMPT: &str =
    "This sign-in link was requested from another browser or device. Request a new link here.";

static SYNC_RUNNING: AtomicBool = AtomicBool::new(false);
static WAITING: Mutex<Option<WaitingChanges>> = Mutex::new(None);
#[cfg(test)]
pub(crate) static ENGINE_TEST_LOCK: Mutex<()> = Mutex::new(());

/// Downloaded changes held until the screen has saved its own edits.
struct WaitingChanges {
    original: Value,
    merged: Value,
    base: SyncBase,
}

pub struct FinishedSync {
    pub local: Value,
    pub merged: Value,
    pub base: SyncBase,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AccountStatus {
    pub configured: bool,
    pub email: Option<String>,
    /// The address sign-in links return to on this host; the frontend only hands the
    /// core links that start with it.
    pub sign_in_callback: String,
}

struct Running;

impl Running {
    fn acquire() -> Result<Self, String> {
        SYNC_RUNNING
            .compare_exchange(false, true, Ordering::AcqRel, Ordering::Acquire)
            .map_err(|_| "Sync is already running.".to_string())?;
        Ok(Self)
    }
}

impl Drop for Running {
    fn drop(&mut self) {
        SYNC_RUNNING.store(false, Ordering::Release);
    }
}

pub fn status(host: &impl Host) -> Result<AccountStatus, String> {
    let session = host.load_session()?;
    Ok(AccountStatus {
        configured: SupabaseClient::configured().is_ok(),
        email: session.map(|session| session.email),
        sign_in_callback: host.sign_in_callback().base.to_string(),
    })
}

pub async fn request_email_link(host: &impl Host, email: &str) -> Result<(), String> {
    let client = SupabaseClient::configured()?;
    let attempt = AuthAttempt::new();
    host.save_auth_attempt(&attempt)?;
    if let Err(error) = client
        .request_email_link(EmailLinkRequest {
            email,
            attempt: &attempt,
            callback: host.sign_in_callback(),
        })
        .await
    {
        host.clear_auth_attempt()?;
        return Err(error);
    }
    Ok(())
}

pub fn start_google_sign_in(host: &impl Host) -> Result<String, String> {
    let client = SupabaseClient::configured()?;
    let attempt = AuthAttempt::new();
    host.save_auth_attempt(&attempt)?;
    Ok(client.google_authorize_url(&attempt, host.sign_in_callback()))
}

/// A link opened where sign-in did not start has no attempt to finish here.
pub async fn complete_sign_in(host: &impl Host, url: &str) -> Result<(), String> {
    let attempt = host
        .load_auth_attempt()?
        .ok_or_else(|| NO_AUTH_ATTEMPT.to_string())?;
    let code = callback_code(url, &attempt, host.sign_in_callback())?;
    let client = SupabaseClient::configured()?;
    let session = client.exchange_code(&code, &attempt).await?;
    host.save_session(&session.account)?;
    host.clear_auth_attempt()
}

pub fn sign_out(host: &impl Host) -> Result<(), String> {
    set_waiting(None)?;
    host.clear()?;
    host.remove_sync_base()
}

pub async fn delete_cloud_data(host: &impl Host) -> Result<(), String> {
    let _running = Running::acquire()?;
    let client = SupabaseClient::configured()?;
    let session = refreshed_session(host, &client).await?;
    client.delete_vault(&session).await?;
    set_waiting(None)?;
    host.remove_sync_base()?;
    host.clear()
}

/// Returns whether changes from another device are waiting to be applied.
pub async fn sync_now(host: &impl Host, choice: Option<FirstSyncChoice>) -> Result<bool, String> {
    let _running = Running::acquire()?;
    set_waiting(None)?;
    let client = SupabaseClient::configured()?;
    let session = refreshed_session(host, &client).await?;
    let local = host.load_state()?;
    let base = host.load_sync_base()?;
    check_base_account(base.as_ref(), &session.account.user_id)?;
    let vault = client.fetch_vault(&session).await?;
    let Resolved {
        merged,
        expected_version,
        remote,
    } = resolve(ResolveContext {
        local: &local,
        base: base.as_ref(),
        vault: vault.as_ref(),
        choice,
    })?;
    let portable = cloud_state(&merged);
    let version = if remote.as_ref() == Some(&portable) {
        expected_version
    } else {
        let snapshot = encode_snapshot(&portable)?;
        client
            .write_vault(
                &session,
                VaultWrite {
                    expected_version,
                    snapshot: &snapshot,
                },
            )
            .await?
    };
    let base = SyncBase {
        user_id: session.account.user_id,
        version,
        state: portable,
    };
    finish_sync(
        host,
        FinishedSync {
            local,
            merged,
            base,
        },
    )
}

/// After the cloud accepted `merged`, records the base when this device already
/// matches it, or holds the changes for `apply_changes` and returns true.
pub fn finish_sync(host: &impl LibraryStore, finished: FinishedSync) -> Result<bool, String> {
    let latest = host.load_state()?;
    if local_update(&finished.local, &latest, &finished.merged)?.is_none() {
        host.save_sync_base(&finished.base)?;
        return Ok(false);
    }
    set_waiting(Some(WaitingChanges {
        original: finished.local,
        merged: finished.merged,
        base: finished.base,
    }))?;
    Ok(true)
}

/// Saves downloaded changes; until this runs, the next sync simply repeats them.
pub fn apply_changes(host: &impl Host) -> Result<(), String> {
    let _running = Running::acquire()?;
    let Some(waiting) = set_waiting(None)? else {
        return Ok(());
    };
    let latest = host.load_state()?;
    if let Some(next) = local_update(&waiting.original, &latest, &waiting.merged)? {
        keep_replaced_library(host, &latest)?;
        host.save_state(&next)?;
    }
    host.save_sync_base(&waiting.base)
}

fn keep_replaced_library(host: &impl LibraryStore, latest: &Value) -> Result<(), String> {
    if latest.is_null() {
        return Ok(());
    }
    host.keep_before_sync(latest)
}

fn set_waiting(next: Option<WaitingChanges>) -> Result<Option<WaitingChanges>, String> {
    let mut waiting = WAITING
        .lock()
        .map_err(|_| "Sync stopped unexpectedly. Restart Bartleby.".to_string())?;
    Ok(std::mem::replace(&mut *waiting, next))
}

async fn refreshed_session(
    host: &impl CredentialStore,
    client: &SupabaseClient,
) -> Result<Session, String> {
    let account = required_session(host)?;
    let refreshed = client.refresh(&account).await?;
    host.save_session(&refreshed.account)?;
    Ok(refreshed)
}

fn required_session(host: &impl CredentialStore) -> Result<StoredSession, String> {
    host.load_session()?
        .ok_or("Sign in before syncing.".to_string())
}

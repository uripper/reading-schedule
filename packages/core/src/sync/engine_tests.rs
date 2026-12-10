//! Sync engine steps that run without the network, over the in-memory host.
use std::future::Future;
use std::pin::pin;
use std::task::{Context, Poll, Waker};

use serde_json::{json, Value};

use super::auth_flow::SignInCallback;
use super::base::SyncBase;
use super::engine::{
    apply_changes, complete_sign_in, finish_sync, status, FinishedSync, ENGINE_TEST_LOCK,
};
use super::portable::cloud_state;
use super::reconcile::{check_base_account, local_update, resolve, ResolveContext};
use super::snapshot::encode_snapshot;
use super::vault::VaultRow;
use crate::host::memory::MemoryHost;
use crate::host::LibraryStore;
use crate::workspace_model;

const ACCOUNT: &str = "account-a";
const BASE_VERSION: u64 = 1;
const CLOUD_VERSION: u64 = 2;

/// Runs a step that must finish before it reaches the network.
fn ready<T>(future: impl Future<Output = T>) -> T {
    let mut future = pin!(future);
    match future
        .as_mut()
        .poll(&mut Context::from_waker(Waker::noop()))
    {
        Poll::Ready(output) => output,
        Poll::Pending => panic!("expected the step to finish without the network"),
    }
}

fn library(books: Value) -> Value {
    json!({
        "state_version": 2,
        "active_workspace_id": "home",
        "app_preferences": {},
        "feature_flags": {},
        "workspaces": [{
            "id": "home", "name": "Home", "archived": false,
            "created_at": "2026-01-01T00:00:00Z", "revision": 1,
            "snapshot": {"books": books, "settings": {}, "sessions": [],
                "schedule_completions": {}, "blocked_day_books": {}, "last_result": null}
        }]
    })
}

/// A book as this device saves it after a sync: its cover path is always present.
fn book(book_id: &str, title: &str) -> Value {
    json!({"book_id": book_id, "title": title, "status": "to_read", "progress_percent": 0,
        "cover_local_path": ""})
}

fn book_ids(state: &Value) -> Vec<&str> {
    state["workspaces"][0]["snapshot"]["books"]
        .as_array()
        .unwrap()
        .iter()
        .map(|book| book["book_id"].as_str().unwrap())
        .collect()
}

fn vault(state: &Value, version: u64) -> VaultRow {
    VaultRow {
        version,
        snapshot: encode_snapshot(&cloud_state(state)).unwrap(),
    }
}

fn synced_base(state: &Value) -> SyncBase {
    SyncBase {
        user_id: ACCOUNT.to_string(),
        version: BASE_VERSION,
        state: cloud_state(state),
    }
}

/// Resolves `cloud` against the host's library and base, then finishes the sync.
fn sync_with(host: &MemoryHost, cloud: &VaultRow) -> bool {
    let local = host.load_state().unwrap();
    let base = host.load_sync_base().unwrap();
    let resolved = resolve(ResolveContext {
        local: &local,
        base: base.as_ref(),
        vault: Some(cloud),
        choice: None,
    })
    .unwrap();
    let next_base = SyncBase {
        user_id: ACCOUNT.to_string(),
        version: cloud.version,
        state: cloud_state(&resolved.merged),
    };
    finish_sync(
        host,
        FinishedSync {
            local,
            merged: resolved.merged,
            base: next_base,
        },
    )
    .unwrap()
}

#[test]
fn sync_now_merges_and_saves_base() {
    let _guard = ENGINE_TEST_LOCK.lock().unwrap();
    let synced = library(json!([book("a", "Dune")]));
    let host = MemoryHost::default();
    let mut local = synced.clone();
    local["workspaces"][0]["snapshot"]["books"][0]["title"] = json!("Dune Messiah");
    host.save_state(&local).unwrap();
    host.save_sync_base(&synced_base(&synced)).unwrap();

    let has_waiting_changes = sync_with(&host, &vault(&synced, CLOUD_VERSION));

    assert!(!has_waiting_changes);
    let base = host.load_sync_base().unwrap().unwrap();
    assert_eq!(base.version, CLOUD_VERSION);
    assert_eq!(base.state, cloud_state(&local));
    assert_eq!(host.load_state().unwrap(), local);
}

#[test]
fn downloaded_changes_wait_until_applied() {
    let _guard = ENGINE_TEST_LOCK.lock().unwrap();
    let synced = library(json!([book("a", "Dune")]));
    let host = MemoryHost::default();
    let mut local = synced.clone();
    local["workspaces"][0]["snapshot"]["books"][0]["title"] = json!("Dune Messiah");
    host.save_state(&local).unwrap();
    host.save_sync_base(&synced_base(&synced)).unwrap();
    let mut cloud = synced.clone();
    cloud["workspaces"][0]["snapshot"]["books"]
        .as_array_mut()
        .unwrap()
        .push(book("b", "Emma"));

    assert!(sync_with(&host, &vault(&cloud, CLOUD_VERSION)));
    assert_eq!(host.load_state().unwrap(), local);
    assert_eq!(
        host.load_sync_base().unwrap().unwrap().version,
        BASE_VERSION
    );

    apply_changes(&host).unwrap();

    let saved = host.load_state().unwrap();
    assert_eq!(host.before_sync(), Some(local.clone()));
    assert_eq!(book_ids(&saved), ["a", "b"]);
    assert_eq!(
        saved["workspaces"][0]["snapshot"]["books"][0]["title"],
        "Dune Messiah"
    );
    assert_eq!(
        host.load_sync_base().unwrap().unwrap().version,
        CLOUD_VERSION
    );
}

#[test]
fn empty_library_has_no_before_sync_copy() {
    let _guard = ENGINE_TEST_LOCK.lock().unwrap();
    let host = MemoryHost::default();
    host.save_state(&Value::Null).unwrap();
    let next = library(json!([book("a", "Dune")]));
    let base = synced_base(&next);
    assert!(finish_sync(
        &host,
        FinishedSync {
            local: Value::Null,
            merged: next,
            base
        }
    )
    .unwrap());
    apply_changes(&host).unwrap();
    assert_eq!(host.before_sync(), None);
}

#[test]
fn callback_without_attempt_explains_browser_mismatch() {
    let host = MemoryHost::default();
    let url = "https://app.readbartleby.com/auth/callback?state=a&code=b";

    let result = ready(complete_sign_in(&host, url));

    assert_eq!(
        result,
        Err("This sign-in link was requested from another browser or device. Request a new link here.".to_string())
    );
}

#[test]
fn another_accounts_base_cannot_drive_a_merge() {
    let base = SyncBase {
        user_id: "account-a".into(),
        version: 1,
        state: json!({}),
    };
    assert!(check_base_account(Some(&base), "account-b").is_err());
    assert!(check_base_account(Some(&base), "account-a").is_ok());
}

#[test]
fn fresh_device_accepts_an_existing_cloud_library() {
    let snapshot = workspace_model::migrate_to_app_state(
        &json!({"state_version":1,"books":[],"sessions":[],"settings":{}}),
    )
    .unwrap();
    let vault = VaultRow {
        version: 1,
        snapshot: encode_snapshot(&snapshot).unwrap(),
    };
    let result = resolve(ResolveContext {
        local: &Value::Null,
        base: None,
        vault: Some(&vault),
        choice: None,
    })
    .unwrap();
    assert_eq!(result.merged, snapshot);
}

#[test]
fn resaved_examples_do_not_return_after_taking_the_cloud_library() {
    let examples = bartleby_planner::sample_payload().unwrap()["books"].clone();
    let original = library(examples);
    let mut latest = original.clone();
    latest["workspaces"][0]["snapshot"]["books"][0]["shelf"] = json!("");
    let cloud = library(json!([{"book_id": "cloud", "title": "Cloud book"}]));
    let saved = local_update(&original, &latest, &cloud).unwrap().unwrap();
    assert_eq!(book_ids(&saved), ["cloud"]);
}

#[test]
fn status_reports_the_hosts_sign_in_callback() {
    let desktop = status(&MemoryHost::new(SignInCallback::DESKTOP)).unwrap();
    let web = status(&MemoryHost::new(SignInCallback::WEB)).unwrap();

    assert_eq!(desktop.sign_in_callback, "bartleby://auth/callback");
    assert_eq!(
        web.sign_in_callback,
        "https://app.readbartleby.com/auth/callback"
    );
    assert_eq!(
        serde_json::to_value(&web).unwrap()["signInCallback"],
        "https://app.readbartleby.com/auth/callback"
    );
}

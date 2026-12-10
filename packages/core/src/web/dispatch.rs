//! Runs one host command against a host's saved data. Each command reads the same
//! arguments, in the same camelCase keys, as the matching desktop command and returns
//! the same JSON. Desktop-only commands say so instead of failing obscurely.
use std::cell::RefCell;

use serde::de::DeserializeOwned;
use serde_json::{json, Value};

use crate::backup;
use crate::book_search;
use crate::covers;
use crate::host::Host;
use crate::planning::{self, PlanCacheState, PlanRequest};
use crate::state::{LoadResult, SOURCE_FRESH, SOURCE_JSON_PRIMARY};
use crate::sync::engine;
use crate::workspaces::library;

const DESKTOP_ONLY_MESSAGE: &str = "This feature is available in the desktop app.";

thread_local! {
    /// The browser keeps one planner cache for the life of the page.
    static PLAN_CACHE: RefCell<PlanCacheState> = RefCell::new(PlanCacheState::default());
}

/// Runs `command` with `args` (a JSON object) and returns its JSON result.
pub async fn dispatch(host: &impl Host, command: &str, args: &Value) -> Result<Value, String> {
    match command {
        "account_status" => encoded(engine::status(host)?),
        "account_request_email_link" => {
            engine::request_email_link(host, &required::<String>(args, "email")?).await?;
            Ok(Value::Null)
        }
        "account_start_google_sign_in" => encoded(engine::start_google_sign_in(host)?),
        "account_complete_sign_in" => {
            engine::complete_sign_in(host, &required::<String>(args, "url")?).await?;
            Ok(Value::Null)
        }
        "account_apply_changes" => {
            engine::apply_changes(host)?;
            Ok(Value::Null)
        }
        "account_sync_now" => encoded(engine::sync_now(host, optional(args, "choice")?).await?),
        "account_sign_out" => {
            engine::sign_out(host)?;
            Ok(Value::Null)
        }
        "account_delete_cloud_data" => {
            engine::delete_cloud_data(host).await?;
            Ok(Value::Null)
        }
        "app_data_export" => export_app_data(host),
        "app_data_import" => import_app_data(host, &required::<String>(args, "payloadJson")?),
        "books_search" => {
            let query = required::<String>(args, "query")?;
            let author = required::<bool>(args, "author")?;
            encoded(book_search::search_books(&query, author).await?)
        }
        "cover_download" => Ok(json!(remote_cover_url(optional(args, "url")?))),
        "cover_import" => import_cover(optional(args, "dataUrl")?),
        "plan_generate" => generate_plan(required(args, "payload")?),
        "plan_sample" => bartleby_planner::sample_payload(),
        "state_load" => load_state(host),
        "state_save" => encoded(library::save_snapshot(host, &required(args, "request")?)?),
        "workspace_list" => encoded(library::list(host)?),
        "workspace_load" => encoded(library::load(
            host,
            &required::<String>(args, "workspaceId")?,
        )?),
        "workspace_snapshots" => encoded(library::snapshots(host)?),
        "workspace_select" => {
            library::select(host, &required::<String>(args, "workspaceId")?)?;
            Ok(Value::Null)
        }
        "workspace_create" => {
            let default_settings = bartleby_planner::sample_payload()?["settings"].clone();
            encoded(library::create(
                host,
                &required(args, "request")?,
                &default_settings,
            )?)
        }
        "workspace_rename" => encoded(library::rename(
            host,
            &required::<String>(args, "workspaceId")?,
            &required::<String>(args, "name")?,
        )?),
        "workspace_set_archived" => encoded(library::set_archived(
            host,
            &required::<String>(args, "workspaceId")?,
            required::<bool>(args, "archived")?,
        )?),
        "workspace_delete" => encoded(library::delete(host, &required(args, "request")?)?),
        "workspace_transfer_books" => {
            encoded(library::transfer_books(host, &required(args, "request")?)?)
        }
        "workspace_set_session_completion" => encoded(library::set_session_completion(
            host,
            &required(args, "request")?,
        )?),
        "kobo_read_progress"
        | "window_zoom_in"
        | "window_zoom_out"
        | "window_zoom_reset"
        | "state_run_maintenance"
        | "app_data_save"
        | "app_update_check" => Err(DESKTOP_ONLY_MESSAGE.to_string()),
        other => Err(format!("Unknown command: {other}")),
    }
}

fn encoded(value: impl serde::Serialize) -> Result<Value, String> {
    serde_json::to_value(value).map_err(|error| format!("Unable to encode command result: {error}"))
}

fn required<T: DeserializeOwned>(args: &Value, key: &str) -> Result<T, String> {
    let value = args
        .get(key)
        .ok_or_else(|| format!("Missing argument `{key}`."))?;
    serde_json::from_value(value.clone())
        .map_err(|error| format!("Invalid argument `{key}`: {error}"))
}

fn optional<T: DeserializeOwned>(args: &Value, key: &str) -> Result<Option<T>, String> {
    match args.get(key) {
        None | Some(Value::Null) => Ok(None),
        Some(value) => serde_json::from_value(value.clone())
            .map(Some)
            .map_err(|error| format!("Invalid argument `{key}`: {error}")),
    }
}

fn load_state(host: &impl Host) -> Result<Value, String> {
    let state = host.load_state()?;
    let source = if state.is_null() {
        SOURCE_FRESH
    } else {
        SOURCE_JSON_PRIMARY
    };
    library::project_active_load(LoadResult {
        source,
        source_path: String::new(),
        state,
        warning_code: None,
        warning_message: None,
    })
}

fn export_app_data(host: &impl Host) -> Result<Value, String> {
    let created_at = chrono::Utc::now().to_rfc3339();
    encoded(backup::export_library(&host.load_state()?, &created_at)?)
}

fn import_app_data(host: &impl Host, payload_json: &str) -> Result<Value, String> {
    let (state, result) = backup::import_library(payload_json)?;
    host.save_state(&state)?;
    encoded(result)
}

/// The browser keeps remote covers as the address they came from, so nothing is fetched.
fn remote_cover_url(url: Option<String>) -> String {
    covers::parsed_http_cover_url(url.as_deref())
        .map(|parsed| parsed.to_string())
        .unwrap_or_default()
}

fn import_cover(data_url: Option<String>) -> Result<Value, String> {
    let (bytes, _extension) = covers::parse_cover_data_url(data_url.as_deref())
        .ok_or_else(|| "Cover image must be a PNG, JPEG, or WebP data URL.".to_string())?;
    Ok(json!(covers::cover_data_url(&covers::shrink_cover(
        &bytes
    )?)))
}

fn generate_plan(payload: Value) -> Result<Value, String> {
    let command_started_at = web_time::Instant::now();
    let response = PLAN_CACHE.with(|state| {
        let state = state.borrow();
        let latest_request_id = state.latest_request_id();
        let request = PlanRequest::new(&latest_request_id, state.next_request_id());
        planning::generate_plan_timed(
            &state.shared(),
            request,
            planning::TimedPlanInput {
                command_started_at,
                payload,
            },
        )
    })?;
    encoded(response)
}

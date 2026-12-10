use reqwest::{header::RETRY_AFTER, Client, RequestBuilder, Response};
use std::sync::{Mutex, OnceLock};
use std::time::Duration;
use web_time::Instant;

use super::{
    diagnostics::{fetch_error, FetchError, FetchErrorContext, FetchedDocs, SearchRequest},
    models::search_docs_parse_result,
};

struct ResponseMetadata {
    retry_after: Option<String>,
    status: u16,
}

#[cfg(not(target_arch = "wasm32"))]
const REQUEST_INTERVAL: Duration = Duration::from_millis(334);
#[cfg(target_arch = "wasm32")]
const REQUEST_INTERVAL: Duration = Duration::from_secs(1);
static NEXT_REQUEST: OnceLock<Mutex<Instant>> = OnceLock::new();

#[cfg(target_arch = "wasm32")]
#[wasm_bindgen::prelude::wasm_bindgen(
    inline_js = "export function waitForOpenLibrary(ms) { return new Promise(resolve => setTimeout(resolve, ms)); }"
)]
extern "C" {
    #[wasm_bindgen::prelude::wasm_bindgen(js_name = waitForOpenLibrary)]
    fn wait_for_open_library(milliseconds: f64) -> js_sys::Promise;
}

/// Paces Open Library requests across concurrent lookups in this app instance.
pub async fn fetch_all_docs(
    client: &Client,
    requests: Vec<SearchRequest>,
) -> Vec<(SearchRequest, Result<FetchedDocs, FetchError>)> {
    let mut results = Vec::with_capacity(requests.len());
    for request in requests {
        wait_for_request().await;
        let result = fetched_docs(client, &request).await;
        results.push((request, result));
    }
    results
}

fn request_wait(now: Instant, next_request: &mut Instant) -> Duration {
    let scheduled = (*next_request).max(now);
    *next_request = scheduled + REQUEST_INTERVAL;
    scheduled.duration_since(now)
}

async fn wait_for_request() {
    let now = Instant::now();
    let schedule = NEXT_REQUEST.get_or_init(|| Mutex::new(now));
    let duration = {
        let mut next_request = schedule.lock().unwrap_or_else(|error| error.into_inner());
        request_wait(now, &mut next_request)
    };
    if duration.is_zero() {
        return;
    }
    sleep_for_request(duration).await;
}

#[cfg(not(target_arch = "wasm32"))]
async fn sleep_for_request(duration: Duration) {
    tokio::time::sleep(duration).await;
}

#[cfg(target_arch = "wasm32")]
async fn sleep_for_request(duration: Duration) {
    let _ =
        wasm_bindgen_futures::JsFuture::from(wait_for_open_library(duration.as_millis() as f64))
            .await;
}

async fn fetched_docs(client: &Client, request: &SearchRequest) -> Result<FetchedDocs, FetchError> {
    let started_at = Instant::now();
    let response = send_search_request(client, request, &started_at).await?;
    let metadata = validated_response_metadata(&response, &started_at)?;
    let payload = decoded_search_payload(response, &metadata, &started_at).await?;
    let parse_result = search_docs_parse_result(payload);
    Ok(FetchedDocs {
        docs: parse_result.docs,
        docs_field_present: parse_result.docs_field_present,
        elapsed_ms: elapsed_ms(&started_at),
        raw_doc_count: parse_result.raw_doc_count,
        retry_after: metadata.retry_after,
        status: metadata.status,
        skipped_doc_count: parse_result.skipped_doc_count,
    })
}

async fn send_search_request(
    client: &Client,
    request: &SearchRequest,
    started_at: &Instant,
) -> Result<Response, FetchError> {
    search_request_builder(client, &request.url)
        .send()
        .await
        .map_err(|error| {
            fetch_error(
                format!("Book search failed: {error}"),
                FetchErrorContext {
                    elapsed_ms: elapsed_ms(started_at),
                    retry_after: None,
                    status: None,
                },
            )
        })
}

#[cfg(not(target_arch = "wasm32"))]
pub(super) fn search_request_builder(client: &Client, url: &str) -> RequestBuilder {
    client.get(url).header(
        reqwest::header::USER_AGENT,
        "Bartleby (kripper11@gmail.com)",
    )
}

#[cfg(target_arch = "wasm32")]
pub(super) fn search_request_builder(client: &Client, url: &str) -> RequestBuilder {
    client.get(url)
}

fn validated_response_metadata(
    response: &Response,
    started_at: &Instant,
) -> Result<ResponseMetadata, FetchError> {
    let metadata = response_metadata(response);
    response.error_for_status_ref().map_err(|error| {
        fetch_error(
            format!("Book search failed: {error}"),
            FetchErrorContext {
                elapsed_ms: elapsed_ms(started_at),
                retry_after: metadata.retry_after.clone(),
                status: Some(metadata.status),
            },
        )
    })?;
    Ok(metadata)
}

async fn decoded_search_payload(
    response: Response,
    metadata: &ResponseMetadata,
    started_at: &Instant,
) -> Result<serde_json::Value, FetchError> {
    response.json::<serde_json::Value>().await.map_err(|error| {
        fetch_error(
            format!("Unable to decode search response: {error}"),
            FetchErrorContext {
                elapsed_ms: elapsed_ms(started_at),
                retry_after: metadata.retry_after.clone(),
                status: Some(metadata.status),
            },
        )
    })
}

fn response_metadata(response: &Response) -> ResponseMetadata {
    ResponseMetadata {
        retry_after: retry_after(response),
        status: response.status().as_u16(),
    }
}

fn retry_after(response: &Response) -> Option<String> {
    response
        .headers()
        .get(RETRY_AFTER)
        .and_then(|value| value.to_str().ok())
        .map(str::to_string)
}

fn elapsed_ms(started_at: &Instant) -> u64 {
    u64::try_from(started_at.elapsed().as_millis()).unwrap_or(u64::MAX)
}

#[cfg(test)]
mod tests {
    use super::{request_wait, REQUEST_INTERVAL};
    use std::time::Duration;
    use web_time::Instant;

    #[test]
    fn search_requests_are_spaced_by_the_platform_interval() {
        let now = Instant::now();
        let mut next_request = now;

        assert_eq!(request_wait(now, &mut next_request), Duration::ZERO);
        assert_eq!(request_wait(now, &mut next_request), REQUEST_INTERVAL);
        assert_eq!(request_wait(now, &mut next_request), REQUEST_INTERVAL * 2);
    }

    #[test]
    fn idle_time_resets_the_request_schedule() {
        let now = Instant::now();
        let mut next_request = now;
        request_wait(now, &mut next_request);

        assert_eq!(
            request_wait(now + Duration::from_secs(3), &mut next_request),
            Duration::ZERO
        );
    }
}

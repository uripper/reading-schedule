//! Shared scheduling core for native and browser hosts.

#[cfg(not(target_arch = "wasm32"))]
pub mod benchmark;
mod book_order;
#[cfg(test)]
mod book_order_tests;
mod calendar;
#[cfg(test)]
mod calendar_tests;
mod coerce;
mod day_order;
mod deadlines;
mod greedy_support;
mod horizon;
#[cfg(test)]
mod horizon_tests;
mod models;
#[cfg(test)]
mod order_tests;
mod parse;
mod parse_reservations;
#[cfg(test)]
mod personas;
mod profile;
#[cfg(test)]
mod regression_tests;
mod report;
mod report_sessions;
#[cfg(test)]
mod report_sessions_tests;
mod report_status;
#[cfg(test)]
mod reservation_tests;
mod solve;
#[cfg(test)]
mod test_support;
#[cfg(test)]
mod tests;
mod timings;
mod unavailable_books;
mod validate;
mod variety;
mod word_stats;

use web_time::Instant;

use serde_json::Value;

pub use timings::{set_summary_timing, set_summary_timing_flag};

const DEFAULT_SETTINGS_JSON: &str = include_str!("../../data/settings.json");
#[cfg(any(test, feature = "test-support"))]
const FIXTURE_BOOKS_JSON: &str = include_str!("fixture_books.json");

pub type CancellationCheck<'a> = dyn Fn() -> bool + 'a;
pub const PLANNER_SUPERSEDED_MESSAGE: &str = "Planner request superseded.";

fn never_cancel() -> bool {
    false
}

pub(crate) fn fail_if_cancelled(should_cancel: &CancellationCheck<'_>) -> Result<(), String> {
    if should_cancel() {
        return Err(PLANNER_SUPERSEDED_MESSAGE.to_string());
    }
    Ok(())
}

pub fn generate_plan(payload: Value) -> Result<Value, String> {
    generate_plan_with_cancel(&payload, &never_cancel)
}

/// Borrows the request so callers that keep it (such as a cache) need not copy it.
pub fn generate_plan_with_cancel(
    payload: &Value,
    should_cancel: &CancellationCheck<'_>,
) -> Result<Value, String> {
    let total_started_at = Instant::now();
    fail_if_cancelled(should_cancel)?;
    let parse_started_at = Instant::now();
    let planner_input = parse::planner_input(payload)?;
    let parse_ms = timings::elapsed_ms(parse_started_at);
    fail_if_cancelled(should_cancel)?;
    let solve_started_at = Instant::now();
    let result = profile::solve(&planner_input.books, &planner_input.settings, should_cancel)?;
    let solve_ms = timings::elapsed_ms(solve_started_at);
    fail_if_cancelled(should_cancel)?;
    let report_started_at = Instant::now();
    let mut output = report::build_output(&planner_input.books, &planner_input.settings, &result)?;
    let report_ms = timings::elapsed_ms(report_started_at);
    set_summary_timing(&mut output, "native_parse_ms", parse_ms);
    set_summary_timing(&mut output, "native_solve_ms", solve_ms);
    set_summary_timing(&mut output, "native_report_ms", report_ms);
    set_summary_timing(
        &mut output,
        "native_total_ms",
        timings::elapsed_ms(total_started_at),
    );
    Ok(output)
}

/// Settings a new library or workspace starts with.
pub fn default_settings() -> Result<Value, String> {
    serde_json::from_str(DEFAULT_SETTINGS_JSON)
        .map_err(|error| format!("Unable to parse default settings: {error}"))
}

/// Books and default settings for tests; never part of a shipped build.
#[cfg(any(test, feature = "test-support"))]
pub fn fixture_payload() -> Result<Value, String> {
    use serde_json::json;

    let books: Value = serde_json::from_str(FIXTURE_BOOKS_JSON)
        .map_err(|error| format!("Unable to parse fixture books: {error}"))?;
    Ok(json!({
        "books": books,
        "settings": default_settings()?,
    }))
}

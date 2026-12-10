//! Remembers the last few planner results so repeated requests skip the solver.
//!
//! Each entry keeps a hash of its request next to the request itself. A lookup
//! hashes the incoming request once and compares full requests only when the
//! hashes match. Requests are ordered `books` before `settings`, so comparing
//! requests that differ only in settings walks the entire book list first.
//! Results are stored behind an `Arc` and shared with responses, so a cache hit
//! never copies the schedule.

use std::collections::hash_map::DefaultHasher;
use std::collections::VecDeque;
use std::hash::{Hash, Hasher};
use std::sync::atomic::{AtomicU64, Ordering};
use std::sync::{Arc, Mutex, MutexGuard};
use web_time::Instant;

use serde_json::Value;

use super::plan_response::PlanResponse;
use bartleby_planner as native_planner;

const PLAN_CACHE_LIMIT: usize = 5;

#[derive(Debug)]
struct CachedPlan {
    key: u64,
    payload: Value,
    result: Arc<Value>,
}

#[derive(Debug, Default)]
pub struct RecentPlanCache {
    entries: VecDeque<CachedPlan>,
}

impl CachedPlan {
    fn matches(&self, key: u64, payload: &Value) -> bool {
        self.key == key && self.payload == *payload
    }
}

impl RecentPlanCache {
    fn cached_result(&mut self, key: u64, payload: &Value) -> Option<Arc<Value>> {
        let index = self
            .entries
            .iter()
            .position(|entry| entry.matches(key, payload))?;
        let entry = self.entries.remove(index)?;
        let result = Arc::clone(&entry.result);
        self.entries.push_front(entry);
        Some(result)
    }

    fn insert(&mut self, plan: CachedPlan) {
        self.entries
            .retain(|entry| !entry.matches(plan.key, &plan.payload));
        self.entries.push_front(plan);
        self.trim_to_limit();
    }

    fn trim_to_limit(&mut self) {
        self.entries.truncate(PLAN_CACHE_LIMIT);
    }
}

/// Hash of a planner request; equal requests always share a key.
fn payload_key(payload: &Value) -> u64 {
    let mut hasher = DefaultHasher::new();
    payload.hash(&mut hasher);
    hasher.finish()
}

#[derive(Clone, Debug, Default)]
pub struct PlanCacheState {
    cache: Arc<Mutex<RecentPlanCache>>,
    latest_request_id: Arc<AtomicU64>,
}

impl PlanCacheState {
    pub fn latest_request_id(&self) -> Arc<AtomicU64> {
        Arc::clone(&self.latest_request_id)
    }

    pub fn next_request_id(&self) -> u64 {
        self.latest_request_id.fetch_add(1, Ordering::AcqRel) + 1
    }

    pub fn shared(&self) -> Arc<Mutex<RecentPlanCache>> {
        Arc::clone(&self.cache)
    }
}

pub struct PlanRequest<'a> {
    latest_request_id: &'a AtomicU64,
    request_id: u64,
}

pub struct TimedPlanInput {
    pub command_started_at: Instant,
    pub payload: Value,
}

impl PlanRequest<'_> {
    pub fn new(latest_request_id: &AtomicU64, request_id: u64) -> PlanRequest<'_> {
        PlanRequest {
            latest_request_id,
            request_id,
        }
    }

    fn ensure_current(&self) -> Result<(), String> {
        match self.is_superseded() {
            true => Err(native_planner::PLANNER_SUPERSEDED_MESSAGE.to_string()),
            false => Ok(()),
        }
    }

    fn is_superseded(&self) -> bool {
        self.latest_request_id.load(Ordering::Acquire) != self.request_id
    }
}

fn locked(
    shared_cache: &Arc<Mutex<RecentPlanCache>>,
) -> Result<MutexGuard<'_, RecentPlanCache>, String> {
    shared_cache
        .lock()
        .map_err(|_| "Plan cache lock poisoned".to_string())
}

fn cache_hit_response(
    shared: Arc<Value>,
    lookup_started_at: Instant,
    total_started_at: Instant,
) -> PlanResponse {
    let mut response = PlanResponse::new(shared);
    let overlay = response.overlay_mut();
    native_planner::set_summary_timing(
        overlay,
        "cache_lookup_ms",
        lookup_started_at.elapsed().as_millis(),
    );
    native_planner::set_summary_timing(
        overlay,
        "cache_total_ms",
        total_started_at.elapsed().as_millis(),
    );
    native_planner::set_summary_timing_flag(overlay, "cache_hit", true);
    response
}

/// Plans a numbered request and records the time since `command_started_at` as
/// `command_total_ms`, so desktop and browser hosts report timings the same way. The
/// host numbers the request and starts the clock when the command arrives, before any
/// wait for a worker thread, so ids follow arrival order.
pub fn generate_plan_timed(
    shared_cache: &Arc<Mutex<RecentPlanCache>>,
    request: PlanRequest<'_>,
    input: TimedPlanInput,
) -> Result<PlanResponse, String> {
    let mut response = generate_plan(shared_cache, request, input.payload)?;
    native_planner::set_summary_timing(
        response.overlay_mut(),
        "command_total_ms",
        input.command_started_at.elapsed().as_millis(),
    );
    Ok(response)
}

pub fn generate_plan(
    shared_cache: &Arc<Mutex<RecentPlanCache>>,
    request: PlanRequest<'_>,
    payload: Value,
) -> Result<PlanResponse, String> {
    let total_started_at = Instant::now();
    request.ensure_current()?;
    let lookup_started_at = Instant::now();
    let key = payload_key(&payload);
    if let Some(shared) = locked(shared_cache)?.cached_result(key, &payload) {
        let response = cache_hit_response(shared, lookup_started_at, total_started_at);
        request.ensure_current()?;
        return Ok(response);
    }
    let cache_lookup_ms = lookup_started_at.elapsed().as_millis();
    let result = Arc::new(native_planner::generate_plan_with_cancel(
        &payload,
        &|| request.is_superseded(),
    )?);
    request.ensure_current()?;
    let insert_started_at = Instant::now();
    locked(shared_cache)?.insert(CachedPlan {
        key,
        payload,
        result: Arc::clone(&result),
    });
    let mut response = PlanResponse::new(result);
    let overlay = response.overlay_mut();
    native_planner::set_summary_timing(overlay, "cache_lookup_ms", cache_lookup_ms);
    native_planner::set_summary_timing(
        overlay,
        "cache_insert_ms",
        insert_started_at.elapsed().as_millis(),
    );
    native_planner::set_summary_timing(
        overlay,
        "cache_total_ms",
        total_started_at.elapsed().as_millis(),
    );
    native_planner::set_summary_timing_flag(overlay, "cache_hit", false);
    Ok(response)
}

#[cfg(test)]
#[path = "plan_cache_tests.rs"]
mod tests;

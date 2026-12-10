use super::{
    generate_plan, generate_plan_timed, payload_key, CachedPlan, PlanRequest, RecentPlanCache,
    PLAN_CACHE_LIMIT,
};
use crate::planning::PlanResponse;
use bartleby_planner as native_planner;
use serde_json::{json, Value};
use std::sync::atomic::AtomicU64;
use std::sync::{Arc, Mutex};

const CURRENT_REQUEST_ID: u64 = 1;

fn current_request_id() -> Arc<AtomicU64> {
    Arc::new(AtomicU64::new(CURRENT_REQUEST_ID))
}

fn as_json(response: &PlanResponse) -> Value {
    serde_json::to_value(response).expect("expected serialized plan response")
}

fn run(cache: &Arc<Mutex<RecentPlanCache>>, payload: Value) -> Value {
    let latest_request_id = current_request_id();
    let request = PlanRequest::new(&latest_request_id, CURRENT_REQUEST_ID);
    as_json(&generate_plan(cache, request, payload).expect("expected plan"))
}

fn insert(cache: &mut RecentPlanCache, payload: Value, result: Value) {
    cache.insert(CachedPlan {
        key: payload_key(&payload),
        payload,
        result: Arc::new(result),
    });
}

fn lookup(cache: &mut RecentPlanCache, payload: &Value) -> Option<Arc<Value>> {
    cache.cached_result(payload_key(payload), payload)
}

#[test]
fn generate_plan_returns_cached_result_for_matching_payload() {
    let cache = Arc::new(Mutex::new(RecentPlanCache::default()));
    let payload = native_planner::fixture_payload().expect("expected fixture payload");
    let expected = json!({
        "schedule": [],
        "summary": {
            "note": "cached",
            "planner": "cached",
            "status": "cached",
        },
    });
    insert(
        &mut cache.lock().expect("expected cache lock"),
        payload.clone(),
        expected.clone(),
    );
    let actual = run(&cache, payload);
    assert_eq!(actual["schedule"], expected["schedule"]);
    assert_eq!(actual["summary"]["note"], expected["summary"]["note"]);
    assert_eq!(actual["summary"]["planner"], expected["summary"]["planner"]);
    assert_eq!(actual["summary"]["status"], expected["summary"]["status"]);
    assert_eq!(actual["summary"]["timings_ms"]["cache_hit"], true);
}

#[test]
fn cache_hit_returns_the_same_plan_as_the_first_run() {
    let cache = Arc::new(Mutex::new(RecentPlanCache::default()));
    let payload = native_planner::fixture_payload().expect("expected fixture payload");
    let first = run(&cache, payload.clone());
    let second = run(&cache, payload);
    assert_eq!(first["summary"]["timings_ms"]["cache_hit"], false);
    assert_eq!(second["summary"]["timings_ms"]["cache_hit"], true);
    assert_eq!(first["schedule"], second["schedule"]);
    assert_eq!(first["summary"]["per_book"], second["summary"]["per_book"]);
}

#[test]
fn cache_hits_share_the_stored_result_without_changing_it() {
    let cache = Arc::new(Mutex::new(RecentPlanCache::default()));
    let payload = native_planner::fixture_payload().expect("expected fixture payload");
    run(&cache, payload.clone());
    run(&cache, payload.clone());
    let stored = lookup(&mut cache.lock().expect("expected cache lock"), &payload)
        .expect("expected cached result");
    let again = lookup(&mut cache.lock().expect("expected cache lock"), &payload)
        .expect("expected cached result");
    assert!(Arc::ptr_eq(&stored, &again));
    assert!(stored["summary"]["timings_ms"].get("cache_hit").is_none());
    assert!(stored["summary"]["timings_ms"]
        .get("cache_total_ms")
        .is_none());
}

#[test]
fn equal_payloads_built_in_a_different_key_order_hit_the_cache() {
    let mut cache = RecentPlanCache::default();
    insert(
        &mut cache,
        json!({ "books": [1], "settings": { "a": 1, "b": 2 } }),
        json!({ "result": "kept" }),
    );
    let reordered = json!({ "settings": { "b": 2, "a": 1 }, "books": [1] });
    assert_eq!(
        lookup(&mut cache, &reordered).as_deref(),
        Some(&json!({ "result": "kept" }))
    );
}

#[test]
fn settings_only_changes_miss_the_cache() {
    let mut cache = RecentPlanCache::default();
    insert(
        &mut cache,
        json!({ "books": [1, 2, 3], "settings": { "start_date": "2026-01-01" } }),
        json!({ "result": "old" }),
    );
    let changed = json!({ "books": [1, 2, 3], "settings": { "start_date": "2026-01-02" } });
    assert!(lookup(&mut cache, &changed).is_none());
}

#[test]
fn reinserting_a_payload_replaces_its_entry() {
    let mut cache = RecentPlanCache::default();
    insert(
        &mut cache,
        json!({ "request": 1 }),
        json!({ "result": "old" }),
    );
    insert(
        &mut cache,
        json!({ "request": 1 }),
        json!({ "result": "new" }),
    );
    assert_eq!(cache.entries.len(), 1);
    assert_eq!(
        lookup(&mut cache, &json!({ "request": 1 })).as_deref(),
        Some(&json!({ "result": "new" }))
    );
}

#[test]
fn generate_plan_returns_superseded_error_for_stale_request() {
    let cache = Arc::new(Mutex::new(RecentPlanCache::default()));
    let latest_request_id = Arc::new(AtomicU64::new(CURRENT_REQUEST_ID + 1));
    let payload = native_planner::fixture_payload().expect("expected fixture payload");
    let request = PlanRequest::new(&latest_request_id, CURRENT_REQUEST_ID);
    let error = match generate_plan(&cache, request, payload) {
        Ok(_) => panic!("expected superseded planner error"),
        Err(error) => error,
    };

    assert_eq!(error, native_planner::PLANNER_SUPERSEDED_MESSAGE);
    assert!(cache
        .lock()
        .expect("expected cache lock")
        .entries
        .is_empty());
}

#[test]
fn timed_plan_keeps_the_callers_request_number_and_records_command_total() {
    let cache = Arc::new(Mutex::new(RecentPlanCache::default()));
    let latest_request_id = Arc::new(AtomicU64::new(CURRENT_REQUEST_ID + 1));
    let payload = native_planner::fixture_payload().expect("expected fixture payload");
    let stale = PlanRequest::new(&latest_request_id, CURRENT_REQUEST_ID);
    let started_at = web_time::Instant::now();
    let error = match generate_plan_timed(
        &cache,
        stale,
        super::TimedPlanInput {
            command_started_at: started_at,
            payload: payload.clone(),
        },
    ) {
        Ok(_) => panic!("expected superseded planner error"),
        Err(error) => error,
    };
    assert_eq!(error, native_planner::PLANNER_SUPERSEDED_MESSAGE);

    let current = PlanRequest::new(&latest_request_id, CURRENT_REQUEST_ID + 1);
    let response = generate_plan_timed(
        &cache,
        current,
        super::TimedPlanInput {
            command_started_at: started_at,
            payload,
        },
    )
    .expect("expected current request to plan");
    assert!(as_json(&response)["summary"]["timings_ms"]["command_total_ms"].is_number());
}

#[test]
fn recent_plan_cache_evicts_oldest_entry_after_limit() {
    let mut cache = RecentPlanCache::default();
    for index in 0..=PLAN_CACHE_LIMIT {
        insert(
            &mut cache,
            json!({
                "request": index,
            }),
            json!({
                "result": index,
            }),
        );
    }
    assert_eq!(cache.entries.len(), PLAN_CACHE_LIMIT);
    assert!(lookup(&mut cache, &json!({ "request": 0 })).is_none());
    assert_eq!(
        lookup(&mut cache, &json!({ "request": PLAN_CACHE_LIMIT })).as_deref(),
        Some(&json!({
            "result": PLAN_CACHE_LIMIT,
        }))
    );
}

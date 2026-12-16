//! Planner response that shares its schedule with the plan cache.
//!
//! A plan can hold hundreds of thousands of sessions. Copying the cached
//! result for every response would cost time and memory in proportion to the
//! schedule, so a response keeps the result behind an `Arc` and owns only a
//! copy of its `summary`, the one part each response changes (timings and the
//! cache flag). It serializes to exactly the JSON of the result with that
//! summary in place, so the frontend sees no difference.

use std::sync::Arc;

use serde::ser::{Serialize, SerializeMap, Serializer};
use serde_json::{Map, Value};

const SUMMARY_FIELD: &str = "summary";

type SerializeResult<S> = Result<<S as Serializer>::Ok, <S as Serializer>::Error>;

pub struct PlanResponse {
    /// `{"summary": ...}` copied from `shared`; empty when the result has no summary.
    overlay: Value,
    shared: Arc<Value>,
}

impl PlanResponse {
    pub fn new(shared: Arc<Value>) -> Self {
        Self {
            overlay: summary_overlay(&shared),
            shared,
        }
    }

    /// The per-response fields, shaped like the result so the planner's
    /// `set_summary_timing` helpers can edit them.
    pub fn overlay_mut(&mut self) -> &mut Value {
        &mut self.overlay
    }
}

impl Serialize for PlanResponse {
    fn serialize<S: Serializer>(&self, serializer: S) -> Result<S::Ok, S::Error> {
        serialize_with_overlay(&self.shared, &self.overlay, serializer)
    }
}

/// `{"summary": ...}` copied from a result, or `{}` when it has no summary.
fn summary_overlay(shared: &Value) -> Value {
    let fields = shared
        .get(SUMMARY_FIELD)
        .map(|summary| (SUMMARY_FIELD.to_string(), summary.clone()))
        .into_iter()
        .collect::<Map<_, _>>();
    Value::Object(fields)
}

/// Writes `shared` field by field, taking each field from `overlay` when it has one.
fn serialize_with_overlay<S: Serializer>(
    shared: &Value,
    overlay: &Value,
    serializer: S,
) -> SerializeResult<S> {
    let Some(fields) = shared.as_object() else {
        return shared.serialize(serializer);
    };
    let mut map = serializer.serialize_map(Some(fields.len()))?;
    for (key, value) in fields {
        map.serialize_entry(key, overlay.get(key).unwrap_or(value))?;
    }
    map.end()
}

#[cfg(test)]
mod tests {
    use std::sync::Arc;

    use serde_json::json;

    use super::PlanResponse;
    use bartleby_planner as native_planner;

    #[test]
    fn serializes_like_the_result_with_the_edited_summary() {
        let shared = Arc::new(json!({
            "schedule": [{ "book_id": "a", "minutes": 30 }],
            "summary": { "status": "FEASIBLE" },
        }));
        let mut response = PlanResponse::new(Arc::clone(&shared));
        native_planner::set_summary_timing(response.overlay_mut(), "cache_total_ms", 4);

        let serialized = serde_json::to_value(&response).expect("expected serialized response");
        assert_eq!(
            serialized,
            json!({
                "schedule": [{ "book_id": "a", "minutes": 30 }],
                "summary": { "status": "FEASIBLE", "timings_ms": { "cache_total_ms": 4 } },
            })
        );
        assert_eq!(shared["summary"], json!({ "status": "FEASIBLE" }));
    }

    #[test]
    fn serializes_results_without_a_summary_unchanged() {
        let shared = Arc::new(json!({ "schedule": [] }));
        let mut response = PlanResponse::new(Arc::clone(&shared));
        native_planner::set_summary_timing(response.overlay_mut(), "cache_total_ms", 1);

        let serialized = serde_json::to_value(&response).expect("expected serialized response");
        assert_eq!(serialized, *shared);
    }
}

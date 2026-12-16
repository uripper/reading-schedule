//! The hands-on planner drags, edits, and removes sessions all day. Whatever
//! they placed is theirs: a replan works around it and never counts it twice.

use serde_json::{json, Value};

use super::support::{book, plan, settings, with, MONDAY, TUESDAY, WEDNESDAY};

/// Monday holds a session the reader placed: 10 minutes, 2,000 words.
fn kept_monday(minutes_per_day: i64) -> Value {
    let mut own = settings(minutes_per_day);
    own["reserved_book_ids_by_date"] = json!({ (MONDAY): ["mine"] });
    own["reserved_minutes_by_date"] = json!({ (MONDAY): 10 });
    own["reserved_sessions_by_date"] = json!({ (MONDAY): 1 });
    own["reserved_words_by_book_id"] = json!({ "mine": 2_000 });
    own
}

#[test]
fn a_kept_session_is_not_scheduled_again() {
    let plan = plan(vec![book("mine", 10_000)], kept_monday(30));

    assert!(plan.on(MONDAY).is_empty());
    assert_eq!(plan.words_for("mine"), 8_000);
}

#[test]
fn only_the_unclaimed_minutes_of_a_day_are_used() {
    let plan = plan(
        vec![book("mine", 10_000), book("other", 50_000)],
        kept_monday(30),
    );

    assert_eq!(plan.minutes_by_day()[MONDAY], 20);
}

#[test]
fn new_sessions_are_numbered_after_kept_ones() {
    let plan = plan(
        vec![book("mine", 10_000), book("other", 50_000)],
        kept_monday(30),
    );

    assert_eq!(plan.for_book("other")[0].index, 2);
}

#[test]
fn a_kept_session_is_not_mistaken_for_reading_already_done() {
    let plan = plan(vec![book("mine", 10_000)], kept_monday(30));

    let summary = &plan.output["summary"]["per_book"]["mine"];
    assert_eq!(summary["remaining_words"], 10_000);
    assert_eq!(summary["finished"], true);
}

#[test]
fn claiming_more_than_the_book_holds_simply_finishes_it() {
    let mut own = kept_monday(30);
    own["reserved_words_by_book_id"] = json!({ "mine": 99_000 });

    let plan = plan(vec![book("mine", 10_000)], own);

    assert!(plan.rows.is_empty());
    assert_eq!(plan.status(), "FEASIBLE");
    assert_eq!(
        plan.output["summary"]["per_book"]["mine"]["remaining_words"],
        10_000
    );
}

#[test]
fn an_overbooked_day_gets_nothing_more() {
    let mut own = kept_monday(30);
    own["reserved_minutes_by_date"] = json!({ (MONDAY): 500 });

    let plan = plan(vec![book("mine", 10_000), book("other", 9_000)], own);

    assert!(plan.on(MONDAY).is_empty());
}

#[test]
fn a_removed_book_stays_off_that_day_only() {
    let own = with(
        settings(15),
        "excluded_book_ids_by_date",
        json!({ (TUESDAY): ["mine"] }),
    );

    let plan = plan(vec![book("mine", 9_000)], own);

    assert_eq!(plan.on(MONDAY), ["mine"]);
    assert!(plan.on(TUESDAY).is_empty());
    assert_eq!(plan.on(WEDNESDAY), ["mine"]);
}

#[test]
fn leftovers_about_deleted_books_are_harmless() {
    let mut own = kept_monday(30);
    own["reserved_book_ids_by_date"] = json!({ (MONDAY): ["ghost"] });
    own["reserved_words_by_book_id"] = json!({ "ghost": 5 });
    own["excluded_book_ids_by_date"] = json!({ (TUESDAY): ["ghost"] });

    let plan = plan(vec![book("mine", 1_000)], own);

    assert_eq!(plan.words_for("mine"), 1_000);
}

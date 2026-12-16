//! The newcomer has just installed Bartleby. They own one or two books, accept
//! the defaults, sometimes type odd values, and give up if nothing appears.

use serde_json::json;

use super::support::{book, plan, settings, try_plan, with, MONDAY, WORDS_PER_MINUTE};

#[test]
fn an_empty_library_gives_an_empty_plan_rather_than_an_error() {
    let plan = plan(Vec::new(), settings(30));

    assert!(plan.rows.is_empty());
    assert_eq!(plan.warning(), "");
}

#[test]
fn the_first_book_starts_today() {
    let plan = plan(vec![book("first", 60_000)], settings(30));

    assert_eq!(plan.first_day("first"), MONDAY);
}

#[test]
fn every_word_of_the_first_book_is_planned_exactly_once() {
    let plan = plan(vec![book("first", 61_234)], settings(30));

    assert_eq!(plan.words_for("first"), 61_234);
    assert_eq!(plan.rows.iter().filter(|row| row.finish).count(), 1);
    assert!(plan.rows.last().expect("sessions").finish);
}

#[test]
fn only_a_title_and_a_length_are_needed() {
    let plan = plan(
        vec![json!({ "title": "Bare", "words_total": 1_000 })],
        json!({ "minutes_per_day": 30, "wpm_base": 250 }),
    );

    assert_eq!(plan.rows.len(), 1);
}

#[test]
fn a_one_word_book_takes_one_minute() {
    let plan = plan(vec![book("haiku", 1)], settings(30));

    assert_eq!(plan.rows.len(), 1);
    assert_eq!(plan.rows[0].minutes, 1);
}

#[test]
fn a_zero_reading_speed_is_refused_with_a_reason() {
    let error = try_plan(
        vec![book("first", WORDS_PER_MINUTE)],
        with(settings(30), "wpm_base", json!(0)),
    )
    .expect_err("nothing can be read at zero words per minute");

    assert!(error.contains("wpm_base"), "{error}");
}

#[test]
fn the_slowest_allowed_speed_still_finishes_the_hardest_book() {
    let hard = with(book("hard", 100), "difficulty", json!(10));

    let plan = plan(vec![hard], with(settings(30), "wpm_base", json!(1)));

    assert_eq!(plan.status(), "FEASIBLE");
    assert_eq!(plan.words_for("hard"), 100);
}

#[test]
fn a_mistyped_weekday_is_an_error_not_a_crash() {
    let error = try_plan(
        vec![book("first", 1_000)],
        with(
            settings(30),
            "minutes_by_weekday",
            json!({ "\u{e9}t\u{e9}": 20 }),
        ),
    )
    .expect_err("not a weekday");

    assert!(error.contains("Mon..Sun"), "{error}");
}

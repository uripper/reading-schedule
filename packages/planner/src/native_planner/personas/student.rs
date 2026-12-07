//! The student juggles hard textbooks with due dates, sets priorities, and
//! has a different amount of time each weekday, especially around exams.

use serde_json::json;

use super::support::{book, plan, settings, try_plan, with, MONDAY, TUESDAY, WEDNESDAY};

#[test]
fn the_earlier_due_date_goes_first_among_equals() {
    let later = with(book("a-later", 3_000), "deadline", json!("2026-06-30"));
    let sooner = with(book("b-sooner", 3_000), "deadline", json!("2026-05-25"));

    let plan = plan(vec![later, book("a-none", 3_000), sooner], settings(15));

    assert_eq!(plan.on(MONDAY), ["b-sooner"]);
    assert_eq!(plan.on(TUESDAY), ["a-later"]);
}

#[test]
fn a_due_date_outranks_priority() {
    let due = with(book("due", 3_000), "deadline", json!("2026-06-30"));
    let top = with(book("top", 3_000), "priority", json!(1));

    let plan = plan(vec![due, top], settings(15));

    assert_eq!(plan.on(MONDAY), ["due"]);
    assert_eq!(plan.on(TUESDAY), ["top"]);
}

#[test]
fn a_due_date_outranks_a_book_already_started() {
    let due = with(book("due", 3_000), "deadline", json!(MONDAY));
    let started = with(
        with(book("started", 6_000), "progress_percent", json!(50)),
        "remaining_words",
        json!(3_000),
    );

    assert_eq!(plan(vec![due, started], settings(15)).on(MONDAY), ["due"]);
}

#[test]
fn two_books_on_one_day_are_listed_soonest_due_first() {
    let later = with(book("a-later", 3_000), "deadline", json!("2026-06-30"));
    let sooner = with(book("b-sooner", 3_000), "deadline", json!(MONDAY));
    let later = with(later, "priority", json!(1));

    assert_eq!(
        plan(vec![later, sooner], settings(30)).on(MONDAY),
        ["b-sooner", "a-later"]
    );
}

#[test]
fn books_that_come_before_a_due_book_are_hurried_too() {
    let second = with(book("second", 3_000), "blocked_by", json!("first"));
    let third = with(book("third", 3_000), "blocked_by", json!("second"));
    let third = with(third, "deadline", json!(WEDNESDAY));
    let top = with(book("top", 3_000), "priority", json!(1));

    let plan = plan(vec![top, book("first", 3_000), second, third], settings(15));

    assert_eq!(plan.first_day("third"), WEDNESDAY);
}

#[test]
fn an_earlier_book_due_later_still_takes_the_sequels_date() {
    let first = with(book("first", 3_000), "deadline", json!("2027-01-01"));
    let sequel = with(book("sequel", 3_000), "blocked_by", json!("first"));
    let sequel = with(sequel, "deadline", json!(TUESDAY));
    let other = with(book("other", 3_000), "deadline", json!(WEDNESDAY));

    let plan = plan(vec![other, first, sequel], settings(15));

    assert_eq!(plan.first_day("sequel"), TUESDAY);
    assert_eq!(plan.first_day("other"), WEDNESDAY);
}

#[test]
fn a_due_date_already_missed_does_not_break_the_plan() {
    let overdue = with(book("overdue", 3_000), "deadline", json!("2020-01-01"));

    assert_eq!(plan(vec![overdue], settings(15)).status(), "FEASIBLE");
}

#[test]
fn a_malformed_due_date_is_named_in_the_error() {
    let broken = with(book("broken", 3_000), "deadline", json!("next tuesday"));

    let error = try_plan(vec![broken], settings(15)).expect_err("not a date");

    assert!(error.contains("next tuesday"), "{error}");
}

#[test]
fn a_harder_book_takes_longer() {
    let minutes = |difficulty| {
        let text = with(book("text", 10_000), "difficulty", json!(difficulty));
        plan(vec![text], settings(600))
            .rows
            .iter()
            .map(|row| row.minutes)
            .sum::<i64>()
    };

    assert_eq!(minutes(1), 40);
    assert_eq!(minutes(6), 80);
    assert_eq!(minutes(10), 400);
}

#[test]
fn each_weekday_uses_its_own_minutes() {
    let timetable = with(
        settings(20),
        "minutes_by_weekday",
        json!({ "Mon": 10, "Tue": 45 }),
    );

    let plan = plan(vec![book("text", 100_000)], timetable);

    let days = plan.minutes_by_day();
    assert_eq!(days[MONDAY], 10);
    assert_eq!(days[TUESDAY], 45);
    assert_eq!(days["2026-05-20"], 20);
}

#[test]
fn cramming_around_the_clock_never_exceeds_a_day() {
    let plan = plan(vec![book("text", 2_000_000)], settings(1_440));

    assert!(plan.rows.iter().all(|row| row.minutes <= 1_440));
    assert_eq!(plan.words_for("text"), 2_000_000);
}

#[test]
fn an_exam_date_too_close_names_the_unfinished_books() {
    let cutoff = with(settings(15), "end_date", json!(TUESDAY));

    let plan = plan(vec![book("Anatomy", 90_000)], cutoff);

    assert_eq!(plan.status(), "INCOMPLETE");
    assert!(plan.warning().contains("Anatomy"));
}

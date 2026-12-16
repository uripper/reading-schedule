//! The commuter who likes variety sets a minimum number of books per day.

use serde_json::{json, Value};

use super::support::{book, plan, settings, with, MONDAY, TUESDAY};

fn at_least(books: i64, minutes: i64) -> Value {
    with(settings(minutes), "min_books_per_day", json!(books))
}

#[test]
fn without_a_minimum_one_book_fills_the_day() {
    let plan = plan(vec![book("a", 60_000), book("b", 60_000)], settings(30));

    assert_eq!(plan.on(MONDAY), ["a"]);
}

#[test]
fn a_minimum_of_two_splits_every_day_between_two_books() {
    let plan = plan(vec![book("a", 60_000), book("b", 60_000)], at_least(2, 30));

    assert_eq!(plan.rows.len(), 40);
    assert!(plan.rows.iter().all(|row| row.minutes == 15));
}

#[test]
fn the_same_books_continue_instead_of_new_ones_starting() {
    let books = ["a", "b", "c", "d"].map(|id| book(id, 6_000)).to_vec();

    let plan = plan(books, at_least(2, 30));

    assert_eq!(plan.on(MONDAY), ["a", "b"]);
    assert_eq!(plan.on(TUESDAY), ["a", "b"]);
}

#[test]
fn the_last_book_left_gets_the_whole_day() {
    let plan = plan(vec![book("a", 3_000), book("b", 60_000)], at_least(2, 30));

    let minutes = plan.minutes_by_day();
    let last = plan.last_day("b");
    assert!(minutes
        .iter()
        .all(|(day, minutes)| *day == last || *minutes == 30));
    assert_eq!(plan.status(), "FEASIBLE");
}

#[test]
fn a_book_waiting_for_another_does_not_count() {
    let sequel = with(book("sequel", 6_000), "blocked_by", json!("first"));

    let plan = plan(vec![book("first", 6_000), sequel], at_least(2, 30));

    assert_eq!(plan.on(MONDAY), ["first"]);
    assert_eq!(plan.on(TUESDAY), ["sequel"]);
}

#[test]
fn the_maximum_wins_over_the_minimum() {
    let books = ["a", "b", "c"].map(|id| book(id, 60_000)).to_vec();

    assert_eq!(plan(books, at_least(9, 30)).on(MONDAY).len(), 2);
}

#[test]
fn a_minimum_below_one_changes_nothing() {
    let books = || vec![book("a", 60_000), book("b", 60_000)];

    assert_eq!(plan(books(), at_least(0, 30)).on(MONDAY), ["a"]);
    assert_eq!(plan(books(), at_least(-5, 30)).on(MONDAY), ["a"]);
}

#[test]
fn a_session_placed_by_hand_counts_toward_the_minimum() {
    let kept = with(
        with(
            with(
                at_least(2, 30),
                "reserved_book_ids_by_date",
                json!({ MONDAY: ["mine"] }),
            ),
            "reserved_minutes_by_date",
            json!({ MONDAY: 10 }),
        ),
        "reserved_sessions_by_date",
        json!({ MONDAY: 1 }),
    );

    let plan = plan(vec![book("a", 60_000), book("b", 60_000)], kept);

    assert_eq!(plan.on(MONDAY), ["a"]);
    assert_eq!(plan.on(TUESDAY), ["a", "b"]);
}

#[test]
fn one_minute_cannot_be_split() {
    let plan = plan(vec![book("a", 2_000), book("b", 2_000)], at_least(2, 1));

    assert_eq!(plan.on(MONDAY), ["a"]);
    assert_eq!(plan.status(), "FEASIBLE");
}

#[test]
fn variety_never_makes_a_book_late() {
    // Ten full days of reading, due in ten days: there is no time to spare.
    let due = with(book("due", 60_000), "deadline", json!("2026-05-27"));

    let plan = plan(vec![due, book("other", 60_000)], at_least(2, 30));

    assert_eq!(plan.on(MONDAY), ["due"]);
    assert_eq!(plan.last_day("due"), "2026-05-27");
}

#[test]
fn variety_uses_the_time_a_deadline_can_spare() {
    // Ten full days of reading, due in fifteen: five days can go elsewhere.
    let due = with(book("due", 60_000), "deadline", json!("2026-06-01"));

    let plan = plan(vec![due, book("other", 60_000)], at_least(2, 30));

    assert_eq!(plan.on(MONDAY), ["due", "other"]);
    assert_eq!(plan.last_day("due"), "2026-06-01");
}

#[test]
fn variety_respects_every_deadline_at_once() {
    let due = |id, date| with(book(id, 30_000), "deadline", json!(date));
    let books = vec![
        due("a", "2026-05-23"),
        due("b", "2026-05-28"),
        due("c", "2026-06-03"),
        book("free", 60_000),
    ];

    let plan = plan(books, at_least(2, 30));

    assert!(plan.last_day("a") <= "2026-05-23");
    assert!(plan.last_day("b") <= "2026-05-28");
    assert!(plan.last_day("c") <= "2026-06-03");
}

#[test]
fn a_due_book_read_only_on_weekends_keeps_its_weekends() {
    let due = with(book("due", 12_000), "scheduled_days", json!(["Sat"]));
    let due = with(due, "deadline", json!("2026-05-30"));

    let plan = plan(vec![due, book("other", 60_000)], at_least(2, 30));

    assert_eq!(plan.last_day("due"), "2026-05-30");
}

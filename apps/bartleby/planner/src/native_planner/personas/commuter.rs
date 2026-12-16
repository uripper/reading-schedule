//! The commuter reads a few minutes a day on the train. Time is the scarce
//! resource, so a plan may never ask for more than they have, nor waste any.

use serde_json::json;

use super::support::{book, plan, settings, with, MONDAY, TUESDAY, WORDS_PER_MINUTE};

#[test]
fn one_minute_a_day_is_enough_to_make_progress() {
    let plan = plan(vec![book("slow", 10 * WORDS_PER_MINUTE)], settings(1));

    assert_eq!(plan.rows.len(), 10);
    assert_eq!(plan.status(), "FEASIBLE");
}

#[test]
fn no_day_exceeds_the_time_available() {
    let books = (0..20)
        .map(|index| book(&format!("b{index:02}"), 777 + index * 131))
        .collect();

    let plan = plan(books, settings(7));

    assert!(plan.minutes_by_day().values().all(|minutes| *minutes <= 7));
}

#[test]
fn every_day_but_the_last_is_filled() {
    let plan = plan(vec![book("long", 100 * WORDS_PER_MINUTE)], settings(7));

    let days = plan.minutes_by_day();
    assert!(days
        .values()
        .take(days.len() - 1)
        .all(|minutes| *minutes == 7));
}

#[test]
fn leftover_time_after_finishing_goes_to_the_next_book() {
    let plan = plan(
        vec![
            book("a", 4 * WORDS_PER_MINUTE),
            book("b", 20 * WORDS_PER_MINUTE),
        ],
        settings(7),
    );

    assert_eq!(plan.on(MONDAY), ["a", "b"]);
    assert_eq!(plan.minutes_by_day()[MONDAY], 7);
}

#[test]
fn a_per_book_limit_leaves_room_for_a_second_book() {
    let capped = with(book("a", 5_000), "max_minutes_per_day", json!(2));

    let plan = plan(vec![capped, book("b", 5_000)], settings(7));

    assert_eq!(plan.for_book("a")[0].minutes, 2);
    assert_eq!(plan.for_book("b")[0].minutes, 5);
}

#[test]
fn a_book_in_progress_is_finished_before_a_new_one_is_started() {
    let started = with(book("z-started", 10_000), "remaining_words", json!(1_400));

    let plan = plan(vec![book("a-new", 10_000), started], settings(7));

    assert_eq!(plan.on(MONDAY), ["z-started"]);
    assert_eq!(plan.on(TUESDAY), ["a-new"]);
}

#[test]
fn twice_the_time_takes_half_the_days() {
    let days = |minutes| {
        plan(vec![book("a", 140 * WORDS_PER_MINUTE)], settings(minutes))
            .rows
            .len()
    };

    assert_eq!(days(7), 20);
    assert_eq!(days(14), 10);
}

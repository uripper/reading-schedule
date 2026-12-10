//! The hoarder imported thousands of books at once. They expect every one to
//! get a date, the same plan each time, and the top of the pile to come first.

use serde_json::{json, Value};

use super::support::{book, plan, settings, with, MONDAY};

const LIBRARY_SIZE: usize = 2_000;

fn library() -> Vec<Value> {
    (0..LIBRARY_SIZE)
        .map(|index| {
            let words = 200 + (index as i64 * 37) % 900;
            let hoarded = book(&format!("b{index:05}"), words);
            with(hoarded, "priority", json!(1 + index % 5))
        })
        .collect()
}

fn generous() -> Value {
    let wide = with(settings(120), "max_books_per_day", json!(10));
    with(wide, "max_sessions_per_day", json!(10))
}

#[test]
fn every_book_is_finished_exactly_once() {
    let plan = plan(library(), generous());

    assert_eq!(plan.status(), "FEASIBLE");
    let finishes = plan.rows.iter().filter(|row| row.finish).count();
    assert_eq!(finishes, LIBRARY_SIZE);
}

#[test]
fn limits_hold_on_every_day_of_a_years_long_plan() {
    let plan = plan(library(), generous());

    for (date, minutes) in plan.minutes_by_day() {
        assert!(minutes <= 120, "{date}: {minutes} minutes");
        assert!(plan.on(date).len() <= 10, "{date}");
    }
}

#[test]
fn session_numbers_run_from_one_without_gaps_each_day() {
    let plan = plan(library(), generous());

    let mut day = "";
    let mut expected = 0;
    for row in &plan.rows {
        if row.date != day {
            day = &row.date;
            expected = 0;
        }
        expected += 1;
        assert_eq!(row.index, expected, "{day}");
    }
}

#[test]
fn rebuilding_the_plan_changes_nothing() {
    let first = plan(library(), generous());
    let second = plan(library(), generous());

    assert_eq!(first.output["schedule"], second.output["schedule"]);
}

#[test]
fn import_order_does_not_change_the_plan() {
    let mut reversed = library();
    reversed.reverse();

    let first = plan(library(), generous());
    let second = plan(reversed, generous());

    assert_eq!(first.output["schedule"], second.output["schedule"]);
}

#[test]
fn raising_one_book_to_the_top_moves_it_forward() {
    let first_day = |priority| {
        let mut books = library();
        books.push(with(book("urgent", 100), "priority", json!(priority)));
        plan(books, generous()).first_day("urgent").to_string()
    };

    assert!(first_day(1) < first_day(3));
    assert!(first_day(3) < first_day(5));
}

#[test]
fn starting_a_top_priority_book_puts_it_on_day_one() {
    let started = with(book("urgent", 1_000), "remaining_words", json!(500));
    let mut books = library();
    books.push(with(started, "priority", json!(1)));

    assert_eq!(plan(books, generous()).first_day("urgent"), MONDAY);
}

#[test]
fn an_absurd_word_count_is_reported_instead_of_hanging() {
    let plan = plan(vec![book("typo", 999_999_999_999)], settings(1));

    assert_eq!(plan.status(), "INCOMPLETE");
    assert!(plan.warning().contains("typo"));
}

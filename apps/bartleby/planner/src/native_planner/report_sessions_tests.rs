//! Keeps the fast session date format identical to chrono's `%Y-%m-%d`, and
//! sessions in day, priority, book-ID order with one per book per day.

use chrono::NaiveDate;
use serde_json::{json, Value};

use super::generate_plan;
use super::report_sessions::day_key;
use super::test_support::{
    book, planner_settings, HIGHEST_PRIORITY, MINUTES_FOR_ONE_BLOCK, MONDAY_DATE, TUESDAY_DATE,
    WORDS_FOR_ONE_BLOCK,
};

const SAMPLE_DATES: [(i32, u32, u32); 8] = [
    (0, 1, 1),
    (7, 3, 9),
    (999, 12, 31),
    (2026, 2, 28),
    (2400, 2, 29),
    (9999, 12, 31),
    (10000, 1, 1),
    (262_142, 12, 31),
];

#[test]
fn day_key_matches_chrono_format_for_short_and_long_years() {
    for (year, month, day) in SAMPLE_DATES {
        let date = NaiveDate::from_ymd_opt(year, month, day).expect("expected valid sample date");
        assert_eq!(day_key(date), date.format("%Y-%m-%d").to_string());
    }
}

const BOOKS_PER_DAY: i64 = 3;
const MAX_BLOCKS_PER_BOOK: i64 = 2;
const FIVE_BLOCK_DAY_MINUTES: i64 = 5 * MINUTES_FOR_ONE_BLOCK;
const MIDDLE_PRIORITY: i64 = 3;
const LONG_BOOK_WORDS: i64 = 100 * WORDS_FOR_ONE_BLOCK;

fn three_book_plan() -> Value {
    let mut settings = planner_settings(MONDAY_DATE, TUESDAY_DATE, FIVE_BLOCK_DAY_MINUTES);
    settings["max_books_per_day"] = json!(BOOKS_PER_DAY);
    settings["max_sessions_per_day"] = json!(BOOKS_PER_DAY);
    settings["max_blocks_per_book_per_day"] = json!(MAX_BLOCKS_PER_BOOK);
    let mut books = vec![
        book("c-book", "C", MIDDLE_PRIORITY, LONG_BOOK_WORDS),
        book("b-book", "B", HIGHEST_PRIORITY, LONG_BOOK_WORDS),
        book("a-book", "A", HIGHEST_PRIORITY, LONG_BOOK_WORDS),
    ];
    for entry in &mut books {
        entry["words_total"] = json!(LONG_BOOK_WORDS);
    }
    generate_plan(json!({ "books": books, "settings": settings })).expect("expected plan")
}

fn schedule_keys(plan: &Value) -> Vec<(String, String)> {
    plan["schedule"]
        .as_array()
        .expect("expected schedule")
        .iter()
        .map(|row| {
            (
                row["date"].as_str().expect("date").to_string(),
                row["book_id"].as_str().expect("book_id").to_string(),
            )
        })
        .collect()
}

#[test]
fn sessions_are_ordered_by_day_then_priority_then_book_id() {
    let keys = schedule_keys(&three_book_plan());
    let mut expected = keys.clone();
    let priority = |book_id: &str| match book_id {
        "c-book" => MIDDLE_PRIORITY,
        _ => HIGHEST_PRIORITY,
    };
    expected.sort_by(|left, right| {
        left.0
            .cmp(&right.0)
            .then(priority(&left.1).cmp(&priority(&right.1)))
            .then(left.1.cmp(&right.1))
    });
    assert_eq!(keys, expected);
    let monday = keys
        .iter()
        .filter(|(date, _)| date == MONDAY_DATE)
        .map(|(_, book_id)| book_id.as_str())
        .collect::<Vec<_>>();
    assert_eq!(monday, ["a-book", "b-book", "c-book"]);
}

#[test]
fn a_book_read_in_several_chunks_gets_one_session_per_day() {
    let plan = three_book_plan();
    let keys = schedule_keys(&plan);
    let mut unique = keys.clone();
    unique.dedup();
    assert_eq!(keys, unique);
    let monday_minutes = plan["schedule"]
        .as_array()
        .expect("expected schedule")
        .iter()
        .filter(|row| row["date"] == MONDAY_DATE)
        .map(|row| row["minutes"].as_i64().expect("minutes"))
        .sum::<i64>();
    assert_eq!(monday_minutes, FIVE_BLOCK_DAY_MINUTES);
}

//! The series reader links sequels with After Book and never wants a spoiler:
//! no sequel may appear before the book it follows is done.

use serde_json::{json, Value};

use super::support::{
    book, plan, settings, try_plan, with, MONDAY, TUESDAY, WEDNESDAY, WORDS_PER_MINUTE,
};

const VERY_LONG_SERIES: usize = 20_000;

fn after(sequel: Value, blocker: &str) -> Value {
    with(sequel, "blocked_by", json!(blocker))
}

#[test]
fn a_sequel_waits_even_when_it_has_top_priority() {
    let sequel = with(after(book("two", 2_000), "one"), "priority", json!(1));

    let plan = plan(vec![sequel, book("one", 9_000)], settings(15));

    assert_eq!(plan.on(MONDAY), ["one"]);
    assert!(plan.last_day("one") <= plan.first_day("two"));
}

#[test]
fn when_both_fit_in_one_day_the_first_book_is_listed_first() {
    let sequel = with(
        after(book("two", 5 * WORDS_PER_MINUTE), "one"),
        "priority",
        json!(1),
    );

    let plan = plan(
        vec![sequel, book("one", 5 * WORDS_PER_MINUTE)],
        settings(30),
    );

    assert_eq!(plan.on(MONDAY), ["one", "two"]);
}

#[test]
fn a_whole_trilogy_read_in_one_day_is_listed_in_order() {
    let wide = with(settings(60), "max_books_per_day", json!(3));
    let books = vec![
        after(book("a-third", 1_000), "b-second"),
        after(book("b-second", 1_000), "c-first"),
        book("c-first", 1_000),
    ];

    let plan = plan(books, with(wide, "max_sessions_per_day", json!(3)));

    assert_eq!(plan.on(MONDAY), ["c-first", "b-second", "a-third"]);
}

#[test]
fn a_sequel_waits_for_a_session_the_reader_placed_by_hand() {
    let mut own = settings(15);
    own["reserved_book_ids_by_date"] = json!({ (WEDNESDAY): ["one"] });
    own["reserved_minutes_by_date"] = json!({ (WEDNESDAY): 10 });
    own["reserved_sessions_by_date"] = json!({ (WEDNESDAY): 1 });
    own["reserved_words_by_book_id"] = json!({ "one": 2_000 });

    let plan = plan(
        vec![book("one", 2_000), after(book("two", 2_000), "one")],
        own,
    );

    assert!(plan.for_book("one").is_empty());
    assert_eq!(plan.first_day("two"), WEDNESDAY);
}

#[test]
fn a_hand_placed_session_years_away_still_unlocks_its_sequel() {
    let far = "2029-01-01";
    let mut own = settings(15);
    own["reserved_book_ids_by_date"] = json!({ (far): ["one"] });
    own["reserved_words_by_book_id"] = json!({ "one": 2_000 });

    let plan = plan(
        vec![book("one", 2_000), after(book("two", 2_000), "one")],
        own,
    );

    assert_eq!(plan.status(), "FEASIBLE");
    assert_eq!(plan.first_day("two"), far);
}

#[test]
fn unrelated_books_fill_the_days_while_a_sequel_waits() {
    let weekly = with(book("one", 6_000), "scheduled_days", json!(["Mon"]));

    let plan = plan(
        vec![
            weekly,
            after(book("two", 1_000), "one"),
            book("other", 6_000),
        ],
        settings(15),
    );

    assert_eq!(plan.on(TUESDAY), ["other"]);
}

#[test]
fn a_loop_is_explained() {
    let error = try_plan(
        vec![after(book("a", 100), "b"), after(book("b", 100), "a")],
        settings(15),
    )
    .expect_err("a loop can never be read");

    assert!(error.contains("cycle"), "{error}");
}

#[test]
fn an_enormous_series_listed_last_book_first_does_not_crash() {
    let mut books = (1..VERY_LONG_SERIES)
        .map(|index| {
            after(
                book(&format!("b{index:06}"), 10),
                &format!("b{:06}", index - 1),
            )
        })
        .collect::<Vec<_>>();
    books.push(book("b000000", 10));
    books.reverse();
    books.rotate_left(1);
    let wide = with(settings(60), "max_books_per_day", json!(60));

    let plan = plan(books, with(wide, "max_sessions_per_day", json!(60)));

    assert_eq!(plan.rows.len(), VERY_LONG_SERIES);
    assert_eq!(plan.status(), "FEASIBLE");
}

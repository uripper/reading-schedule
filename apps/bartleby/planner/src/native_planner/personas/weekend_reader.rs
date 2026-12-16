//! The weekend reader keeps weekdays free and takes long holidays. A day off
//! is sacred, and coming back must not need any setup.

use serde_json::{json, Value};

use super::support::{book, plan, settings, with, MONDAY, TUESDAY};

const SATURDAY: &str = "2026-05-23";
const SUNDAY: &str = "2026-05-24";
const NEXT_SATURDAY: &str = "2026-05-30";

fn weekends(minutes: i64) -> Value {
    with(
        settings(30),
        "minutes_by_weekday",
        json!({ "Mon": 0, "Tue": 0, "Wed": 0, "Thu": 0, "Fri": 0, "Sat": minutes, "Sun": minutes }),
    )
}

#[test]
fn weekdays_set_to_zero_stay_empty() {
    let plan = plan(vec![book("novel", 90_000)], weekends(60));

    assert!(plan.on(MONDAY).is_empty());
    let days = plan.minutes_by_day();
    let first = days.keys().take(3).copied().collect::<Vec<_>>();
    assert_eq!(first, [SATURDAY, SUNDAY, NEXT_SATURDAY]);
}

#[test]
fn a_book_limited_to_weekends_leaves_weekdays_to_others() {
    let epic = with(
        book("epic", 40_000),
        "scheduled_days",
        json!(["Sat", "Sun"]),
    );
    let epic = with(epic, "priority", json!(1));

    let plan = plan(vec![epic, book("light", 40_000)], settings(30));

    assert_eq!(plan.on(MONDAY), ["light"]);
    assert_eq!(plan.on(SATURDAY), ["epic"]);
}

#[test]
fn a_day_off_is_never_used() {
    let rest = with(weekends(60), "days_off", json!([SATURDAY]));

    let plan = plan(vec![book("novel", 90_000)], rest);

    assert!(plan.on(SATURDAY).is_empty());
    assert!(!plan.on(SUNDAY).is_empty());
}

#[test]
fn the_same_day_off_twice_is_still_one_day() {
    let rest = with(settings(30), "days_off", json!([MONDAY, MONDAY]));

    assert_eq!(plan(vec![book("a", 1_000)], rest).first_day("a"), TUESDAY);
}

#[test]
fn reading_resumes_after_a_two_year_break() {
    let mut day = chrono::NaiveDate::from_ymd_opt(2026, 5, 18).expect("a date");
    let mut off = Vec::new();
    for _ in 0..730 {
        off.push(day.to_string());
        day = day.succ_opt().expect("next day");
    }

    let plan = plan(
        vec![book("novel", 9_000)],
        with(settings(30), "days_off", json!(off)),
    );

    assert_eq!(plan.status(), "FEASIBLE");
    assert_eq!(plan.first_day("novel"), day.to_string());
}

#[test]
fn a_week_with_no_time_at_all_is_explained() {
    let plan = plan(vec![book("novel", 9_000)], weekends(0));

    assert!(plan.rows.is_empty());
    assert_eq!(plan.status(), "INCOMPLETE");
    assert!(plan.warning().contains("novel"));
}

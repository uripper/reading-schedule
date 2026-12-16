//! Checks the closed-form available-minutes total against a day-by-day sum.

use chrono::{Duration, NaiveDate};
use serde_json::json;

use super::calendar::{minutes_for_day, total_available_minutes};
use super::models::Settings;
use super::parse::planner_input;
use super::test_support::{
    book, planner_settings, HIGHEST_PRIORITY, MONDAY_DATE, WORDS_FOR_ONE_BLOCK,
};

const RANGE_LENGTHS: [i64; 12] = [1, 2, 6, 7, 8, 13, 14, 15, 30, 61, 366, 1000];
const DAYS_PER_WEEK: i64 = 7;
const MINUTES_PER_DAY: i64 = 40;

fn monday() -> NaiveDate {
    NaiveDate::parse_from_str(MONDAY_DATE, "%Y-%m-%d").expect("expected Monday date")
}

fn date_key(day: NaiveDate) -> String {
    day.format("%Y-%m-%d").to_string()
}

/// Settings with uneven weekdays, a zero weekday, days off before, inside and
/// after the range, reserved minutes on a day off, and reservations larger
/// than the day.
fn settings_from(start: NaiveDate) -> Settings {
    let mut settings = planner_settings(&date_key(start), &date_key(start), MINUTES_PER_DAY);
    let at = |offset: i64| date_key(start + Duration::days(offset));
    settings["minutes_by_weekday"] = json!({ "Mon": 60, "Tue": 0, "Wed": 25, "Sat": 90 });
    settings["days_off"] = json!([at(-3), at(0), at(4), at(9), at(400), at(2000)]);
    settings["reserved_minutes_by_date"] =
        json!({ (at(-1)): 10, (at(1)): 15, (at(4)): 30, (at(5)): 500, (at(12)): 20, (at(900)): 5 });
    let payload = json!({
        "books": [book("only", "Only", HIGHEST_PRIORITY, WORDS_FOR_ONE_BLOCK)],
        "settings": settings,
    });
    planner_input(&payload)
        .expect("expected planner input")
        .settings
}

fn day_by_day_total(settings: &Settings, end: NaiveDate) -> i64 {
    settings
        .start_date
        .iter_days()
        .take_while(|day| *day <= end)
        .map(|day| {
            let reserved = settings
                .reserved_minutes_by_date
                .get(&day)
                .copied()
                .unwrap_or(0);
            (minutes_for_day(settings, day) - reserved).max(0)
        })
        .sum()
}

#[test]
fn total_matches_a_day_by_day_sum_for_every_start_weekday() {
    for weekday_offset in 0..DAYS_PER_WEEK {
        let settings = settings_from(monday() + Duration::days(weekday_offset));
        for length in RANGE_LENGTHS {
            let end = settings.start_date + Duration::days(length - 1);
            assert_eq!(
                total_available_minutes(&settings, end).expect("expected total"),
                day_by_day_total(&settings, end),
                "start offset {weekday_offset}, {length} days"
            );
        }
    }
}

#[test]
fn total_rejects_an_end_before_the_start() {
    let settings = settings_from(monday());
    assert!(total_available_minutes(&settings, monday() - Duration::days(1)).is_err());
}

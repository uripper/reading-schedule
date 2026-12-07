//! Reading time per day, and in total, from the weekly pattern and overrides.

use chrono::{Datelike, Local, NaiveDate};

use crate::native_planner::models::{Book, MinutesByWeekday, Settings, WEEKDAYS};

const DAYS_PER_WEEK: i64 = 7;

pub fn parse_date(value: &str) -> Result<NaiveDate, String> {
    NaiveDate::parse_from_str(value, "%Y-%m-%d")
        .map_err(|error| format!("invalid date `{value}`: {error}"))
}

pub fn today_local() -> NaiveDate {
    Local::now().date_naive()
}

fn weekday_index(day: NaiveDate) -> usize {
    day.weekday().num_days_from_monday() as usize
}

/// Minutes for each weekday, Monday first: `minutes_by_weekday`, falling back
/// to `minutes_per_day`, resolved once instead of a string lookup per day.
pub fn weekday_minutes(
    minutes_by_weekday: &MinutesByWeekday,
    minutes_per_day: Option<i64>,
) -> [i64; WEEKDAYS.len()] {
    WEEKDAYS.map(|weekday| {
        minutes_by_weekday
            .get(weekday)
            .copied()
            .unwrap_or_else(|| minutes_per_day.unwrap_or(0))
    })
}

pub fn minutes_for_day(settings: &Settings, day: NaiveDate) -> i64 {
    if settings.days_off.contains(&day) {
        return 0;
    }
    settings.weekday_minutes[weekday_index(day)]
}

/// Sums available reading minutes from the start date through `end`.
///
/// Plans without an end date can span centuries, so this does not visit each
/// day. Every weekday contributes its usual minutes times the number of times
/// it occurs in the range; then each day off or day with reserved minutes in
/// the range swaps its usual minutes for its actual ones.
pub fn total_available_minutes(settings: &Settings, end: NaiveDate) -> Result<i64, String> {
    if end < settings.start_date {
        return Err("end_date must be on or after start_date".to_string());
    }
    let corrections = override_days_through(settings, end)
        .map(|day| available_minutes_for_day(settings, day) - usual_minutes(settings, day))
        .sum::<i64>();
    Ok(usual_minutes_through(settings, end) + corrections)
}

/// Minutes a day would have without a day off or reserved minutes.
fn usual_minutes(settings: &Settings, day: NaiveDate) -> i64 {
    settings.weekday_minutes[weekday_index(day)].max(0)
}

/// Usual minutes summed over the range, counting each weekday's occurrences.
fn usual_minutes_through(settings: &Settings, end: NaiveDate) -> i64 {
    let day_count = (end - settings.start_date).num_days() + 1;
    let first_weekday = weekday_index(settings.start_date) as i64;
    (0..DAYS_PER_WEEK)
        .map(|offset| {
            let occurrences = (day_count - offset + DAYS_PER_WEEK - 1) / DAYS_PER_WEEK;
            let weekday = ((first_weekday + offset) % DAYS_PER_WEEK) as usize;
            occurrences * settings.weekday_minutes[weekday].max(0)
        })
        .sum()
}

/// Days off and days with reserved minutes from the start date through `end`, each once.
fn override_days_through(
    settings: &Settings,
    end: NaiveDate,
) -> impl Iterator<Item = NaiveDate> + '_ {
    let reserved_only = settings
        .reserved_minutes_by_date
        .keys()
        .filter(|day| !settings.days_off.contains(day));
    settings
        .days_off
        .iter()
        .chain(reserved_only)
        .copied()
        .filter(move |day| *day >= settings.start_date && *day <= end)
}

pub fn day_capacity_blocks(settings: &Settings, day: NaiveDate) -> i64 {
    available_minutes_for_day(settings, day) / settings.time_quantum_minutes
}

fn available_minutes_for_day(settings: &Settings, day: NaiveDate) -> i64 {
    let reserved = settings
        .reserved_minutes_by_date
        .get(&day)
        .copied()
        .unwrap_or(0);
    (minutes_for_day(settings, day) - reserved).max(0)
}

pub fn book_day_block_limit(book: &Book, settings: &Settings) -> i64 {
    let mut limit = settings.max_blocks_per_book_per_day;
    if let Some(max_minutes_per_day) = book.max_minutes_per_day {
        limit = limit.min(max_minutes_per_day / settings.time_quantum_minutes);
    }
    limit.max(0)
}

pub fn words_per_minute(book: &Book, settings: &Settings) -> f64 {
    let multiplier = settings
        .difficulty_multiplier
        .get(&book.difficulty)
        .copied()
        .unwrap_or(1.0);
    settings.wpm_base as f64 * multiplier
}

/// Words read in one block; at least one, so that very slow reading still makes progress.
pub fn words_per_block(book: &Book, settings: &Settings) -> i64 {
    let words = words_per_minute(book, settings) * settings.time_quantum_minutes as f64;
    (words.round() as i64).max(1)
}

pub fn required_minutes(book: &Book, settings: &Settings) -> i64 {
    let words_per_minute = words_per_minute(book, settings);
    if words_per_minute <= 0.0 {
        return 0;
    }
    (book.remaining_words as f64 / words_per_minute).ceil() as i64
}

pub fn required_total_minutes(books: &[Book], settings: &Settings) -> i64 {
    books
        .iter()
        .map(|book| required_minutes(book, settings))
        .sum()
}

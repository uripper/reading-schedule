//! Request builders and plan queries shared by the reader personas.

use std::collections::BTreeMap;

use serde_json::{json, Value};

use crate::native_planner::generate_plan;

pub const MONDAY: &str = "2026-05-18";
pub const TUESDAY: &str = "2026-05-19";
pub const WEDNESDAY: &str = "2026-05-20";
/// 250 words per minute slowed by the default difficulty of 3.
pub const WORDS_PER_MINUTE: i64 = 200;

pub struct Row {
    pub book_id: String,
    pub date: String,
    pub finish: bool,
    pub index: i64,
    pub minutes: i64,
    pub words: i64,
}

pub struct Plan {
    pub output: Value,
    pub rows: Vec<Row>,
}

/// Settings as the desktop app sends them, starting on a Monday.
pub fn settings(minutes_per_day: i64) -> Value {
    json!({
        "max_blocks_per_book_per_day": 1440,
        "max_books_per_day": 2,
        "max_sessions_per_day": 2,
        "minutes_by_weekday": {},
        "minutes_per_day": minutes_per_day,
        "plan_mode": "finish_soon",
        "start_date": MONDAY,
        "time_quantum_minutes": 1,
        "wpm_base": 250,
    })
}

/// An unstarted book with the app's default priority and difficulty.
pub fn book(book_id: &str, words: i64) -> Value {
    json!({
        "book_id": book_id,
        "difficulty": 3,
        "min_blocks_per_session": 1,
        "priority": 3,
        "progress_percent": 0,
        "remaining_words": words,
        "title": book_id,
        "words_total": words,
    })
}

/// Copies a JSON object with one field replaced.
pub fn with(mut object: Value, field: &str, value: Value) -> Value {
    object[field] = value;
    object
}

pub fn try_plan(books: Vec<Value>, settings: Value) -> Result<Value, String> {
    generate_plan(json!({ "books": books, "settings": settings }))
}

pub fn plan(books: Vec<Value>, settings: Value) -> Plan {
    let output = try_plan(books, settings).expect("the reader should get a plan");
    let rows = output["schedule"]
        .as_array()
        .expect("schedule rows")
        .iter()
        .map(row)
        .collect();
    Plan { output, rows }
}

fn row(value: &Value) -> Row {
    Row {
        book_id: value["book_id"].as_str().expect("book id").to_string(),
        date: value["date"].as_str().expect("date").to_string(),
        finish: value["finish"].as_bool().expect("finish flag"),
        index: value["session_index"].as_i64().expect("session index"),
        minutes: value["minutes"].as_i64().expect("minutes"),
        words: value["words_planned"].as_i64().expect("words"),
    }
}

impl Plan {
    pub fn status(&self) -> &str {
        self.output["summary"]["status"].as_str().expect("status")
    }

    pub fn warning(&self) -> &str {
        self.output["summary"]["feasibility_warning"]
            .as_str()
            .unwrap_or("")
    }

    pub fn for_book(&self, book_id: &str) -> Vec<&Row> {
        self.rows
            .iter()
            .filter(|row| row.book_id == book_id)
            .collect()
    }

    pub fn on(&self, date: &str) -> Vec<&str> {
        self.rows
            .iter()
            .filter(|row| row.date == date)
            .map(|row| row.book_id.as_str())
            .collect()
    }

    pub fn words_for(&self, book_id: &str) -> i64 {
        self.for_book(book_id).iter().map(|row| row.words).sum()
    }

    pub fn first_day(&self, book_id: &str) -> &str {
        &self.for_book(book_id).first().expect("a session").date
    }

    pub fn last_day(&self, book_id: &str) -> &str {
        &self.for_book(book_id).last().expect("a session").date
    }

    pub fn minutes_by_day(&self) -> BTreeMap<&str, i64> {
        let mut totals = BTreeMap::new();
        for row in &self.rows {
            *totals.entry(row.date.as_str()).or_insert(0) += row.minutes;
        }
        totals
    }
}

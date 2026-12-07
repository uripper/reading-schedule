use std::cmp::Ordering;
use std::collections::{BTreeSet, HashMap, HashSet};

use chrono::NaiveDate;

pub type DifficultyMultiplier = HashMap<i64, f64>;
pub type MinutesByWeekday = HashMap<String, i64>;
pub type ReservedBookIdsByDate = HashMap<NaiveDate, HashSet<String>>;
pub type ReservedCountsByDate = HashMap<NaiveDate, i64>;
pub type ReservedWordsByBookId = HashMap<String, i64>;

pub const DEFAULT_DIFFICULTY: i64 = 1;
pub const DEFAULT_MIN_BLOCKS_PER_SESSION: i64 = 2;
pub const DEFAULT_PRIORITY: i64 = 3;
pub const DEFAULT_SOLVER_PROFILE: SolverProfile = SolverProfile::Fast;
pub const FEASIBLE_STATUS_NAME: &str = "FEASIBLE";
pub const INCOMPLETE_STATUS_NAME: &str = "INCOMPLETE";
pub const PLAN_MODE_FINISH_SOON: &str = "finish_soon";
pub const PLAN_MODE_SPREAD_OUT: &str = "spread_out";
pub const WEEKDAYS: [&str; 7] = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

/// Reading blocks one book receives on one day.
#[derive(Clone, Copy, Debug, Eq, PartialEq)]
pub struct Assignment {
    pub blocks: i64,
    pub book_index: usize,
    pub day: NaiveDate,
}

/// Greedy assignments in session order: by day, then book priority, then
/// book ID, except that a book comes after a blocker finished that day. Each book appears at most once per day, always with blocks.
pub type Assignments = Vec<Assignment>;

#[derive(Clone, Debug, Eq, PartialEq)]
pub enum SolverProfile {
    Fast,
}

#[derive(Clone, Debug)]
pub struct Book {
    pub blocked_by: Option<String>,
    pub book_id: String,
    pub deadline: Option<NaiveDate>,
    pub difficulty: i64,
    pub max_minutes_per_day: Option<i64>,
    pub min_blocks_per_session: i64,
    pub priority: i64,
    pub progress_percent: f64,
    /// Unread words left for the planner to place.
    pub remaining_words: i64,
    /// Unread words already claimed by sessions the user keeps.
    pub reserved_words: i64,
    pub scheduled_days: BTreeSet<String>,
    pub title: String,
    pub words_total: Option<i64>,
}

#[derive(Clone, Debug)]
pub struct Settings {
    pub days_off: HashSet<NaiveDate>,
    pub difficulty_multiplier: DifficultyMultiplier,
    /// Optional hard stop; when absent the planner sizes the horizon from the reading load.
    pub end_date: Option<NaiveDate>,
    pub excluded_book_ids_by_date: ReservedBookIdsByDate,
    pub max_blocks_per_book_per_day: i64,
    pub max_books_per_day: i64,
    pub max_sessions_per_day: i64,
    /// Soft minimum; fewer books are planned when fewer can be read.
    pub min_books_per_day: i64,
    pub minutes_by_weekday: MinutesByWeekday,
    pub minutes_per_day: Option<i64>,
    pub plan_mode: String,
    pub reserved_book_ids_by_date: ReservedBookIdsByDate,
    pub reserved_minutes_by_date: ReservedCountsByDate,
    pub reserved_sessions_by_date: ReservedCountsByDate,
    pub reserved_words_by_book_id: ReservedWordsByBookId,
    pub solver_profile: SolverProfile,
    pub start_date: NaiveDate,
    pub time_quantum_minutes: i64,
    pub w_finish: f64,
    pub w_priority: f64,
    pub w_smooth: f64,
    pub w_switch: f64,
    /// Minutes for each weekday, Monday first; derived from `minutes_by_weekday`
    /// and `minutes_per_day` when settings are parsed.
    pub weekday_minutes: [i64; WEEKDAYS.len()],
    pub wpm_base: i64,
}

#[derive(Debug)]
pub struct PlannerInput {
    pub books: Vec<Book>,
    pub settings: Settings,
}

#[derive(Debug)]
pub struct PlanResult {
    pub assignments: Assignments,
    pub deprecation_notice: Option<String>,
    /// The configured `end_date`, or the last day planned when uncapped;
    /// bounds available-minute totals.
    pub horizon_end: NaiveDate,
    pub note: String,
    pub objective: Option<i64>,
    pub planner: String,
    pub status: String,
}

pub fn default_difficulty_multiplier() -> DifficultyMultiplier {
    HashMap::from([
        (1, 1.0),
        (2, 0.9),
        (3, 0.8),
        (4, 0.7),
        (5, 0.6),
        (6, 0.5),
        (7, 0.4),
        (8, 0.3),
        (9, 0.2),
        (10, 0.1),
    ])
}

pub fn default_scheduled_days() -> BTreeSet<String> {
    WEEKDAYS.iter().map(|day| (*day).to_string()).collect()
}

/// Sorts lower numeric priority values before higher values.
pub fn priority_order(left: i64, right: i64) -> Ordering {
    left.cmp(&right)
}

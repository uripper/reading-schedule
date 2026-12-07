use chrono::NaiveDate;

use crate::native_planner::book_order::BookOrder;
use crate::native_planner::calendar::day_capacity_blocks;
use crate::native_planner::day_order;
use crate::native_planner::deadlines::SpareTime;
use crate::native_planner::greedy_support::{
    active_book, active_book_chunk, assign_blocks, day_weekday_bit, due_order, indexed_books,
    next_book, reset_day_state, start_blocks_for_book, GreedyBookState,
};
use crate::native_planner::horizon::Horizon;
use crate::native_planner::models::{Assignment, Assignments, Book, Settings};
use crate::native_planner::unavailable_books::{set_unavailable, UnavailableBooks};
use crate::native_planner::variety::share_day;
use crate::native_planner::{fail_if_cancelled, CancellationCheck};

const MAX_FILL_DAY_ITERATIONS: i64 = 10000;

pub struct DayState<'books, 'state> {
    pub books: &'state mut [GreedyBookState<'books>],
    pub cap: i64,
    pub daily_book_cap: i64,
    pub day: NaiveDate,
    pub unfinished_count: &'state mut usize,
    pub used: Vec<usize>,
    pub weekday_bit: u8,
}

/// Greedy assignments plus the last calendar day the planner examined.
pub struct GreedyPlan {
    pub assignments: Assignments,
    pub last_day: NaiveDate,
}

/// Walks days until every book is finished, the optional end date, or a stall.
pub fn plan_greedy(
    books: &[Book],
    settings: &Settings,
    should_cancel: &CancellationCheck<'_>,
) -> Result<GreedyPlan, String> {
    let mut assignments = Assignments::new();
    let mut book_states = indexed_books(books, settings);
    let mut unfinished_count = book_states
        .iter()
        .filter(|book_state| book_state.remaining > 0.0)
        .count();
    let mut order = BookOrder::new(&book_states);
    // Only sharing a day needs the spare time, which takes a while to work out.
    let mut spare_time =
        (settings.min_books_per_day > 1).then(|| SpareTime::new(&book_states, settings));
    let mut horizon = Horizon::new(settings);
    let mut last_day = settings.start_date;
    let mut next_day = Some(settings.start_date);
    let unavailable = UnavailableBooks::new(books, settings);
    while let Some(day) = next_day.filter(|day| unfinished_count > 0 && horizon.includes(*day)) {
        fail_if_cancelled(should_cancel)?;
        let unavailable_today = unavailable.on(day);
        set_unavailable(&mut book_states, unavailable_today, true);
        let capacity = day_capacity_blocks(settings, day).max(0);
        let mut state = DayState {
            books: &mut book_states,
            cap: capacity,
            daily_book_cap: available_book_slots(settings, day),
            day,
            unfinished_count: &mut unfinished_count,
            used: Vec::new(),
            weekday_bit: day_weekday_bit(day),
        };
        if let Some(spare_time) = &mut spare_time {
            let wanted = settings.min_books_per_day - reserved_books(settings, day);
            share_day(order.indexes(), &mut state, spare_time, wanted);
            spare_time.record_day(capacity);
        }
        plan_day_with_cap(order.indexes(), &mut state, should_cancel)?;
        let read_today = state.used;
        let progressed = read_today
            .iter()
            .any(|index| book_states[*index].assigned_today > 0);
        horizon.record_day(day, progressed);
        assignments.extend(day_assignments(&book_states, day, &read_today));
        order.update(&book_states, &read_today);
        reset_day_state(&mut book_states, &read_today);
        set_unavailable(&mut book_states, unavailable_today, false);
        last_day = day;
        next_day = day.succ_opt();
    }
    Ok(GreedyPlan {
        assignments,
        last_day,
    })
}

/// The day's assignments in session order. Every book given blocks today is
/// in `read_today`, and the day's few entries sort in negligible time, so the
/// whole plan comes out in order without a global sort.
fn day_assignments(
    books: &[GreedyBookState<'_>],
    day: NaiveDate,
    read_today: &[usize],
) -> Vec<Assignment> {
    let mut assignments = read_today
        .iter()
        .filter(|index| books[**index].assigned_today > 0)
        .map(|index| Assignment {
            blocks: books[*index].assigned_today,
            book_index: *index,
            day,
        })
        .collect::<Vec<_>>();
    assignments.sort_unstable_by(|left, right| {
        let left_book = books[left.book_index].book;
        let right_book = books[right.book_index].book;
        due_order(&books[left.book_index], &books[right.book_index])
            .then(left_book.priority.cmp(&right_book.priority))
            .then_with(|| left_book.book_id.cmp(&right_book.book_id))
    });
    day_order::after_blockers(books, assignments)
}

/// Books that already have a kept session on this day.
fn reserved_books(settings: &Settings, day: NaiveDate) -> i64 {
    settings
        .reserved_book_ids_by_date
        .get(&day)
        .map_or(0, |book_ids| book_ids.len() as i64)
}

fn available_book_slots(settings: &Settings, day: NaiveDate) -> i64 {
    let reserved_sessions = settings
        .reserved_sessions_by_date
        .get(&day)
        .copied()
        .unwrap_or(0);
    let book_slots = settings.max_books_per_day - reserved_books(settings, day);
    let session_slots = settings.max_sessions_per_day - reserved_sessions;
    book_slots.min(session_slots).max(0)
}

fn fill_day(
    ordered: &[usize],
    state: &mut DayState<'_, '_>,
    should_cancel: &CancellationCheck<'_>,
) -> Result<(), String> {
    let mut iterations = 0;
    while state.cap > 0
        && iterations < MAX_FILL_DAY_ITERATIONS
        && fill_day_iteration(ordered, state)
    {
        fail_if_cancelled(should_cancel)?;
        iterations += 1;
    }
    Ok(())
}

fn start_next_book(state: &mut DayState<'_, '_>, next_book_index: usize) {
    let start_blocks = start_blocks_for_book(state, next_book_index);
    assign_blocks(state, next_book_index, start_blocks);
    state.books[next_book_index].used_today = true;
    state.used.push(next_book_index);
}

fn assign_active_book(state: &mut DayState<'_, '_>, book_index: usize) -> bool {
    let blocks = active_book_chunk(state, book_index);
    if blocks <= 0 {
        return false;
    }
    assign_blocks(state, book_index, blocks);
    true
}

fn fill_day_step(ordered: &[usize], state: &mut DayState<'_, '_>) -> bool {
    if let Some(book_index) = active_book(state) {
        return assign_active_book(state, book_index);
    }
    let Some(next_book_index) = next_book(ordered, state) else {
        return false;
    };
    start_next_book(state, next_book_index);
    true
}

fn plan_day_with_cap(
    ordered: &[usize],
    state: &mut DayState<'_, '_>,
    should_cancel: &CancellationCheck<'_>,
) -> Result<(), String> {
    if state.cap <= 0 {
        return Ok(());
    }
    fill_day(ordered, state, should_cancel)
}

fn fill_day_iteration(ordered: &[usize], state: &mut DayState<'_, '_>) -> bool {
    let previous_cap = state.cap;
    fill_day_step(ordered, state) && state.cap != previous_cap
}

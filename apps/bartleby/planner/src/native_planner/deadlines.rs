//! Deadline rules: which books a deadline hurries, and how much reading time
//! deadlines leave free for other books.

use chrono::NaiveDate;

use crate::native_planner::calendar::total_available_minutes;
use crate::native_planner::greedy_support::{remaining_blocks, GreedyBookState};
use crate::native_planner::models::{Book, Settings, WEEKDAYS};

/// Each book's due date: the earliest deadline among itself and the books
/// waiting for it, directly or through others.
///
/// Deadlines are handed down the chain of blockers earliest first, stopping at
/// a book that already has a due date, so each book is visited about once.
pub fn due_dates(books: &[Book], blockers: &[Option<usize>]) -> Vec<Option<NaiveDate>> {
    let mut with_deadline = books
        .iter()
        .enumerate()
        .filter_map(|(index, book)| book.deadline.map(|deadline| (deadline, index)))
        .collect::<Vec<_>>();
    with_deadline.sort_unstable();
    let mut due = vec![None; books.len()];
    for (deadline, index) in with_deadline {
        let mut next = Some(index);
        while let Some(hurried) = next.filter(|hurried| due[*hurried].is_none()) {
            due[hurried] = Some(deadline);
            next = blockers[hurried];
        }
    }
    due
}

struct DueBook {
    book_index: usize,
    /// Blocks of reading time from the start of the plan through the due date.
    blocks_until_due: i64,
}

/// Tracks the reading time left over once every due book is finished on time.
pub struct SpareTime {
    /// Soonest due first.
    due_books: Vec<DueBook>,
    elapsed_blocks: i64,
}

impl SpareTime {
    pub fn new(books: &[GreedyBookState<'_>], settings: &Settings) -> Self {
        let mut due_books = books
            .iter()
            .enumerate()
            .filter_map(|(book_index, state)| state.due.map(|due| (due, book_index)))
            .collect::<Vec<_>>();
        due_books.sort_unstable();
        Self {
            due_books: due_books
                .into_iter()
                .map(|(due, book_index)| DueBook {
                    book_index,
                    blocks_until_due: total_available_minutes(settings, due).unwrap_or(0)
                        / settings.time_quantum_minutes,
                })
                .collect(),
            elapsed_blocks: 0,
        }
    }

    /// Records a planned day's reading time, used or not.
    pub fn record_day(&mut self, capacity_blocks: i64) {
        self.elapsed_blocks += capacity_blocks;
    }

    /// Blocks that can go to other books from today on without making any due
    /// book late; zero when a due book can only be read on some days or for a
    /// limited time, because it cannot make up time lost today.
    pub fn blocks(&self, books: &[GreedyBookState<'_>]) -> i64 {
        let mut needed = 0;
        let mut spare = i64::MAX;
        for due in &self.due_books {
            let state = &books[due.book_index];
            let blocks = remaining_blocks(state);
            if blocks == 0 {
                continue;
            }
            if is_restricted(state.book) {
                return 0;
            }
            needed += blocks;
            spare = spare.min(due.blocks_until_due - self.elapsed_blocks - needed);
        }
        spare.max(0)
    }
}

fn is_restricted(book: &Book) -> bool {
    book.max_minutes_per_day.is_some() || book.scheduled_days.len() < WEEKDAYS.len()
}

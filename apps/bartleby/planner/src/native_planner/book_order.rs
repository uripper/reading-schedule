//! Keeps the greedy planner's daily book order without re-sorting every book every day.
//!
//! A book's place in the order depends only on fixed book fields and its
//! remaining words, and remaining words change only for books read that day.
//! So after each day only those books move: each is taken out, and put back
//! where a binary search says it now belongs unless it is finished. Finished
//! books can never be started, so leaving them out does not change any plan.
//!
//! Books being read sit near the front, where a deque moves them without
//! shifting the rest of the library.

use std::cmp::Ordering;
use std::collections::VecDeque;

use crate::native_planner::greedy_support::{due_order, progress_order, GreedyBookState};
use crate::native_planner::models::priority_order;

/// Unfinished book indexes in the order the planner offers them each day.
pub struct BookOrder {
    indexes: VecDeque<usize>,
}

impl BookOrder {
    pub fn new(books: &[GreedyBookState<'_>]) -> Self {
        let mut indexes = (0..books.len())
            .filter(|index| books[*index].remaining > 0.0)
            .collect::<Vec<_>>();
        indexes.sort_by(|left, right| compare_books(books, *left, *right));
        Self {
            indexes: indexes.into(),
        }
    }

    /// The order as a slice. It stays contiguous in practice, because books
    /// are only put back after being taken out, so this rarely moves anything.
    pub fn indexes(&mut self) -> &[usize] {
        self.indexes.make_contiguous()
    }

    /// Repositions books read today; `read_today` lists every book whose remaining words changed.
    pub fn update(&mut self, books: &[GreedyBookState<'_>], read_today: &[usize]) {
        // All are taken out before any goes back, so every search sees a sorted list.
        for read in read_today {
            if let Some(place) = self.indexes.iter().position(|index| index == read) {
                self.indexes.remove(place);
            }
        }
        for read in read_today {
            if books[*read].remaining > 0.0 {
                let place = self
                    .indexes
                    .partition_point(|index| compare_books(books, *index, *read).is_lt());
                self.indexes.insert(place, *read);
            }
        }
    }
}

/// Due date, then priority, progress, remaining words and ID; the ID makes the order total.
fn compare_books(books: &[GreedyBookState<'_>], left: usize, right: usize) -> Ordering {
    let left_state = &books[left];
    let right_state = &books[right];
    let left_book = left_state.book;
    let right_book = right_state.book;
    let progress_comparison = progress_order(
        (left_book, left_state.remaining),
        (right_book, right_state.remaining),
    );
    let remaining_order = left_state
        .remaining
        .partial_cmp(&right_state.remaining)
        .unwrap_or(Ordering::Equal);
    due_order(left_state, right_state)
        .then(priority_order(left_book.priority, right_book.priority))
        .then(progress_comparison)
        .then(remaining_order)
        .then_with(|| left_book.book_id.cmp(&right_book.book_id))
}

//! Books kept off particular days, resolved to book indexes once per plan.
//!
//! Kept sessions reserve a book on a date and the user can remove a book from
//! a date; either way the planner must not start that book there. The planner
//! used to copy each such day's set of book IDs and hash an ID string for every
//! book it considered. This resolves the IDs to indexes once, and each day sets
//! and then clears a flag on just the affected books.

use std::collections::HashMap;

use chrono::NaiveDate;

use crate::native_planner::greedy_support::GreedyBookState;
use crate::native_planner::models::{Book, Settings};

pub struct UnavailableBooks {
    by_date: HashMap<NaiveDate, Vec<usize>>,
}

impl UnavailableBooks {
    /// Every book index matching a reserved or removed ID, by date. IDs that
    /// match no book are dropped; an ID shared by several books blocks them all.
    pub fn new(books: &[Book], settings: &Settings) -> Self {
        let indexes_by_id = indexes_by_id(books);
        let mut by_date = HashMap::<NaiveDate, Vec<usize>>::new();
        let entries = settings
            .reserved_book_ids_by_date
            .iter()
            .chain(&settings.excluded_book_ids_by_date);
        for (date, book_ids) in entries {
            let indexes = book_ids
                .iter()
                .filter_map(|book_id| indexes_by_id.get(book_id.as_str()))
                .flatten();
            by_date.entry(*date).or_default().extend(indexes);
        }
        Self { by_date }
    }

    /// Indexes of the books that may not be started on `day`.
    pub fn on(&self, day: NaiveDate) -> &[usize] {
        self.by_date
            .get(&day)
            .map(Vec::as_slice)
            .unwrap_or_default()
    }
}

fn indexes_by_id(books: &[Book]) -> HashMap<&str, Vec<usize>> {
    let mut indexes = HashMap::<&str, Vec<usize>>::new();
    for (index, book) in books.iter().enumerate() {
        indexes
            .entry(book.book_id.as_str())
            .or_default()
            .push(index);
    }
    indexes
}

/// Marks or clears the day's unavailable books.
pub fn set_unavailable(books: &mut [GreedyBookState<'_>], indexes: &[usize], unavailable: bool) {
    for index in indexes {
        books[*index].unavailable_today = unavailable;
    }
}

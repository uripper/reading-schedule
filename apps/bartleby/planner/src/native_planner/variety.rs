//! Shares a day between several books when the reader sets a minimum number of
//! books per day.
//!
//! The minimum is soft: a day has fewer books when fewer can be read, when the
//! time is too short to split, or when a deadline needs the time.

use crate::native_planner::deadlines::SpareTime;
use crate::native_planner::greedy_support::{
    assign_blocks, can_start_book, remaining_blocks, room, start_blocks_for_book,
};
use crate::native_planner::solve::DayState;

/// Starts up to `book_count` books with an equal share of the day. Time left
/// over is for the caller to fill as on any other day.
pub fn share_day(
    ordered: &[usize],
    state: &mut DayState<'_, '_>,
    spare_time: &SpareTime,
    book_count: i64,
) {
    let wanted = book_count.min(state.daily_book_cap).min(state.cap);
    if wanted <= 1 {
        return;
    }
    let books = ordered
        .iter()
        .copied()
        .filter(|index| can_start_book(state, *index))
        .take(wanted as usize)
        .collect::<Vec<_>>();
    let Some((first, others)) = books.split_first().filter(|(_, others)| !others.is_empty()) else {
        return;
    };
    let share = other_book_share(state, spare_time, *first, others.len() as i64);
    if share == 0 {
        return;
    }
    start(state, *first, state.cap - share * others.len() as i64);
    for index in others {
        start(state, *index, share);
    }
}

/// Blocks for each book after the first. Due books come first in the day's
/// order, so when the first book is not due, no deadline is at stake today.
fn other_book_share(
    state: &DayState<'_, '_>,
    spare_time: &SpareTime,
    first: usize,
    other_count: i64,
) -> i64 {
    let equal_share = state.cap / (other_count + 1);
    if state.books[first].due.is_none() {
        return equal_share;
    }
    equal_share.min(spare_time.blocks(state.books) / other_count)
}

fn start(state: &mut DayState<'_, '_>, index: usize, share: i64) {
    if share < start_blocks_for_book(state, index) {
        return;
    }
    let blocks = share
        .min(room(state, index))
        .min(remaining_blocks(&state.books[index]));
    assign_blocks(state, index, blocks);
    state.books[index].used_today = true;
    state.used.push(index);
}

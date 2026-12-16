//! Orders one day's reading so that a book follows a blocker read the same day.

use std::collections::HashMap;

use crate::native_planner::greedy_support::GreedyBookState;
use crate::native_planner::models::Assignment;

/// Keeps the given order, except that each assignment is preceded by its
/// blocker's when both fall on this day.
pub fn after_blockers(
    books: &[GreedyBookState<'_>],
    assignments: Vec<Assignment>,
) -> Vec<Assignment> {
    let mut waiting = assignments
        .iter()
        .map(|assignment| (assignment.book_index, *assignment))
        .collect::<HashMap<_, _>>();
    let mut ordered = Vec::with_capacity(assignments.len());
    for assignment in &assignments {
        let mut chain = Vec::new();
        let mut next = Some(assignment.book_index);
        while let Some(read) = next.and_then(|index| waiting.remove(&index)) {
            chain.push(read);
            next = books[read.book_index].blocker_index;
        }
        ordered.extend(chain.into_iter().rev());
    }
    ordered
}

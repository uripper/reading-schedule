//! Reader personas: what different people expect of a generated plan.
//!
//! Each module speaks for one kind of reader and states their expectations at
//! low and high load. The renderer half of the same cast lives in
//! `apps/bartleby/frontend/tests/persona-*.test.mjs`. Requests use the settings the
//! app really sends (one-minute blocks, no end date), see `support`.

mod commuter;
mod hands_on_planner;
mod hoarder;
mod newcomer;
mod series_reader;
mod student;
mod support;
mod variety;
mod weekend_reader;

//! A single scheduling implementation shared by desktop and WebAssembly.

mod native_planner;

#[cfg(target_arch = "wasm32")]
mod wasm;

#[cfg(not(target_arch = "wasm32"))]
pub use native_planner::benchmark;
#[cfg(any(test, feature = "test-support"))]
pub use native_planner::fixture_payload;
pub use native_planner::{
    default_settings, generate_plan, generate_plan_with_cancel, set_summary_timing,
    set_summary_timing_flag, CancellationCheck, PLANNER_SUPERSEDED_MESSAGE,
};

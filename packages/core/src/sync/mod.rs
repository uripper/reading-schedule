//! Device-independent rules for reconciling account library snapshots.
pub mod auth;
pub mod auth_flow;
pub mod base;
pub mod initial;
pub mod merge;
pub mod portable;
pub mod record_order;
pub mod session;
pub mod snapshot;
pub mod vault;

#[cfg(test)]
mod auth_flow_tests;
#[cfg(test)]
mod auth_tests;
#[cfg(test)]
mod initial_tests;
#[cfg(test)]
mod portable_tests;
#[cfg(test)]
mod snapshot_tests;
#[cfg(test)]
mod tests;
#[cfg(test)]
mod vault_tests;

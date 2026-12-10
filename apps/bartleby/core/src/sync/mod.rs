//! Account sign-in and sync: device-independent rules for reconciling library
//! snapshots, and the engine that runs one sync through a host.
pub mod auth;
pub mod auth_flow;
pub mod base;
pub mod engine;
pub mod initial;
pub mod merge;
pub mod portable;
pub mod reconcile;
pub mod record_order;
pub mod session;
pub mod snapshot;
pub mod vault;

#[cfg(test)]
mod auth_flow_tests;
#[cfg(test)]
mod auth_tests;
#[cfg(test)]
mod engine_tests;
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

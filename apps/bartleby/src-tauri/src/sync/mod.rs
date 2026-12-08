//! Device-independent rules for reconciling encrypted vault snapshots.
pub mod auth;
pub mod base;
pub mod commands;
pub mod credentials;
pub mod crypto;
pub mod engine;
pub mod initial;
pub mod merge;
pub mod portable;
pub mod vault;

#[cfg(test)]
mod auth_tests;
#[cfg(test)]
mod base_tests;
#[cfg(test)]
mod credentials_tests;
#[cfg(test)]
mod crypto_tests;
#[cfg(test)]
mod engine_tests;
#[cfg(test)]
mod initial_tests;
#[cfg(test)]
mod portable_tests;
#[cfg(test)]
mod tests;
#[cfg(test)]
mod vault_tests;

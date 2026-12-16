//! The last cloud snapshot a device uploaded or accepted, used for three-way merges.
use serde::{Deserialize, Serialize};
use serde_json::Value;

/// Last cloud snapshot that this device successfully uploaded or accepted.
#[derive(Clone, Deserialize, Serialize)]
pub struct SyncBase {
    pub user_id: String,
    pub version: u64,
    pub state: Value,
}

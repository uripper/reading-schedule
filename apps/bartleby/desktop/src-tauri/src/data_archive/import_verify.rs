use std::path::Path;

use crate::state_store;
use bartleby_core::backup::{verify_imported_state, ImportVerification};

pub(super) fn verify_persisted_state(
    data_directory: &Path,
    expected: ImportVerification,
) -> Result<(), String> {
    let loaded_state = state_store::load_state_value_from_directory(data_directory);
    let actual = verify_imported_state(&loaded_state)?;
    if actual == expected {
        return Ok(());
    }
    Err(format!(
        "Post-import storage verification failed. Native import restored {}. Immediate storage load returned {}.",
        expected.summary(),
        actual.summary()
    ))
}

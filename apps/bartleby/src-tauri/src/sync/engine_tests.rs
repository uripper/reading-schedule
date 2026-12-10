use super::engine::check_base_account;
use bartleby_core::sync::base::SyncBase;
use serde_json::json;

#[test]
fn another_accounts_base_cannot_drive_a_merge() {
    let base = SyncBase {
        user_id: "account-a".into(),
        version: 1,
        state: json!({}),
    };
    assert!(check_base_account(Some(&base), "account-b").is_err());
    assert!(check_base_account(Some(&base), "account-a").is_ok());
}

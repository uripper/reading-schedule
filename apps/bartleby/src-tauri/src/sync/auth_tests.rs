//! Auth responses become keyring-only sessions with verified account IDs.
use super::auth::parse_session;

#[test]
fn verifies_session_shape_without_exposing_tokens() {
    let response = r#"{"access_token":"access","refresh_token":"refresh","user":{"id":"3baf7e88-91bd-4810-98cc-c2c03d78fb0e","email":"reader@example.com"}}"#;
    let session = parse_session(response).unwrap();
    assert_eq!(session.user_id, "3baf7e88-91bd-4810-98cc-c2c03d78fb0e");
    assert_eq!(session.email, "reader@example.com");
}

#[test]
fn rejects_missing_or_invalid_account() {
    let missing = r#"{"access_token":"access","refresh_token":"refresh","user":{"id":"","email":"reader@example.com"}}"#;
    assert!(parse_session(missing).is_err());
    let invalid = r#"{"access_token":"access","refresh_token":"refresh","user":{"id":"not-a-uuid","email":"reader@example.com"}}"#;
    assert!(parse_session(invalid).is_err());
}

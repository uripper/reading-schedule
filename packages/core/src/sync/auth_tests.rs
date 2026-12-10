//! Auth responses become keyring-only sessions with verified account IDs.
use reqwest::Client;

use super::{
    auth::{parse_session, SupabaseClient},
    auth_flow::{AuthAttempt, SignInCallback},
};

#[test]
fn verifies_session_shape_without_exposing_tokens() {
    let response = r#"{"access_token":"access","refresh_token":"refresh","user":{"id":"3baf7e88-91bd-4810-98cc-c2c03d78fb0e","email":"reader@example.com"}}"#;
    let session = parse_session(response).unwrap();
    assert_eq!(
        session.account.user_id,
        "3baf7e88-91bd-4810-98cc-c2c03d78fb0e"
    );
    assert_eq!(session.account.email, "reader@example.com");
}

#[test]
fn rejects_missing_or_invalid_account() {
    let missing = r#"{"access_token":"access","refresh_token":"refresh","user":{"id":"","email":"reader@example.com"}}"#;
    assert!(parse_session(missing).is_err());
    let invalid = r#"{"access_token":"access","refresh_token":"refresh","user":{"id":"not-a-uuid","email":"reader@example.com"}}"#;
    assert!(parse_session(invalid).is_err());
}

#[test]
fn google_sign_in_uses_pkce_and_bartleby_callback() {
    let client = SupabaseClient {
        base_url: "https://example.supabase.co".to_string(),
        publishable_key: "sb_publishable_test".to_string(),
        http: Client::new(),
    };
    let attempt = AuthAttempt {
        state: "attempt-1".to_string(),
        verifier: "dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk".to_string(),
    };
    let url = reqwest::Url::parse(&client.google_authorize_url(&attempt, SignInCallback::DESKTOP))
        .unwrap();
    assert_eq!(url.path(), "/auth/v1/authorize");
    let params: std::collections::HashMap<_, _> = url.query_pairs().into_owned().collect();
    assert_eq!(params.get("provider").unwrap(), "google");
    assert_eq!(
        params.get("redirect_to").unwrap(),
        "bartleby://auth/callback?state=attempt-1"
    );
    assert_eq!(params.get("code_challenge_method").unwrap(), "s256");
    assert_eq!(
        params.get("code_challenge").unwrap(),
        "E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM"
    );
}

#[test]
fn a_long_google_session_fits_in_windows_credential_storage() {
    const WINDOWS_CREDENTIAL_BYTES: usize = 2560;
    let response = serde_json::json!({
        "access_token": "a".repeat(WINDOWS_CREDENTIAL_BYTES),
        "refresh_token": "refresh",
        "user": {
            "id": "3baf7e88-91bd-4810-98cc-c2c03d78fb0e",
            "email": "reader@example.com"
        }
    });
    let session = parse_session(&response.to_string()).unwrap();
    let saved = serde_json::to_string(&session.account).unwrap();
    let windows_bytes = saved.encode_utf16().count() * 2;
    assert!(windows_bytes <= WINDOWS_CREDENTIAL_BYTES, "{windows_bytes}");
}

//! A returned browser link belongs to the pending sign-in attempt.
use super::auth_flow::{callback_code, challenge, redirect_url, AuthAttempt};

#[test]
fn callback_accepts_only_the_expected_app_and_attempt() {
    let attempt = AuthAttempt {
        state: "pending-state".to_string(),
        verifier: "verifier".to_string(),
    };
    let valid = "bartleby://auth/callback?state=pending-state&code=one-time-code";
    assert_eq!(callback_code(valid, &attempt).unwrap(), "one-time-code");
    assert!(callback_code(
        "bartleby://auth/callback?state=other&code=one-time-code",
        &attempt
    )
    .is_err());
    assert!(callback_code(
        "habittrack://auth/callback?state=pending-state&code=one-time-code",
        &attempt
    )
    .is_err());
    assert!(callback_code(
        "bartleby://evil/callback?state=pending-state&code=one-time-code",
        &attempt
    )
    .is_err());
    assert!(callback_code(
        "bartleby://auth/callback?state=pending-state&code=one&code=two",
        &attempt
    )
    .is_err());
    assert!(callback_code(
        "bartleby://auth/callback?state=pending-state#access_token=secret",
        &attempt
    )
    .is_err());
}

#[test]
fn pkce_challenge_uses_sha256_and_callback_keeps_state() {
    assert_eq!(
        challenge("dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk"),
        "E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM"
    );
    assert_eq!(
        redirect_url("pending-state"),
        "bartleby://auth/callback?state=pending-state"
    );
}

#[test]
fn an_expired_email_link_explains_why_sign_in_failed() {
    let attempt = AuthAttempt {
        state: "pending-state".to_string(),
        verifier: "verifier".to_string(),
    };
    let expired = "bartleby://auth/callback?error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid+or+has+expired&state=pending-state#error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid+or+has+expired&sb=";
    assert_eq!(
        callback_code(expired, &attempt),
        Err("Sign-in failed: Email link is invalid or has expired".to_string())
    );
}

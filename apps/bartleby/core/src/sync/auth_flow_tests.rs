//! A returned browser link belongs to the pending sign-in attempt.
use super::auth_flow::{callback_code, challenge, redirect_url, AuthAttempt, SignInCallback};

#[test]
fn callback_accepts_only_the_expected_app_and_attempt() {
    let attempt = AuthAttempt {
        state: "pending-state".to_string(),
        verifier: "verifier".to_string(),
    };
    let valid = "bartleby://auth/callback?state=pending-state&code=one-time-code";
    assert_eq!(
        callback_code(valid, &attempt, SignInCallback::DESKTOP).unwrap(),
        "one-time-code"
    );
    assert!(callback_code(
        "bartleby://auth/callback?state=other&code=one-time-code",
        &attempt,
        SignInCallback::DESKTOP
    )
    .is_err());
    assert!(callback_code(
        "habittrack://auth/callback?state=pending-state&code=one-time-code",
        &attempt,
        SignInCallback::DESKTOP
    )
    .is_err());
    assert!(callback_code(
        "bartleby://evil/callback?state=pending-state&code=one-time-code",
        &attempt,
        SignInCallback::DESKTOP
    )
    .is_err());
    assert!(callback_code(
        "bartleby://auth/callback?state=pending-state&code=one&code=two",
        &attempt,
        SignInCallback::DESKTOP
    )
    .is_err());
    assert!(callback_code(
        "bartleby://auth/callback?state=pending-state#access_token=secret",
        &attempt,
        SignInCallback::DESKTOP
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
        redirect_url(SignInCallback::DESKTOP, "pending-state"),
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
        callback_code(expired, &attempt, SignInCallback::DESKTOP),
        Err("Sign-in failed: Email link is invalid or has expired".to_string())
    );
}

fn attempt_with_state(state: &str) -> AuthAttempt {
    AuthAttempt {
        state: state.to_string(),
        verifier: "verifier".to_string(),
    }
}

#[test]
fn web_callback_accepts_matching_https_link() {
    assert_eq!(
        callback_code(
            "https://app.readbartleby.com/auth/callback?state=S&code=C",
            &attempt_with_state("S"),
            SignInCallback::WEB
        ),
        Ok("C".to_string())
    );
}

#[test]
fn web_callback_redirect_points_at_the_web_app() {
    assert_eq!(
        redirect_url(SignInCallback::WEB, "S"),
        "https://app.readbartleby.com/auth/callback?state=S"
    );
}

#[test]
fn preview_callback_uses_its_own_origin() {
    let callback = SignInCallback::web("https://preview.pages.dev").unwrap();
    assert_eq!(
        redirect_url(callback.clone(), "S"),
        "https://preview.pages.dev/auth/callback?state=S"
    );
    assert_eq!(
        callback_code(
            "https://preview.pages.dev/auth/callback?state=S&code=C",
            &attempt_with_state("S"),
            callback.clone()
        ),
        Ok("C".to_string())
    );
    assert!(callback_code(
        "https://app.readbartleby.com/auth/callback?state=S&code=C",
        &attempt_with_state("S"),
        callback
    )
    .is_err());
    assert_eq!(
        redirect_url(SignInCallback::web("http://localhost:5173").unwrap(), "S"),
        "http://localhost:5173/auth/callback?state=S"
    );
}

#[test]
fn web_callback_rejects_desktop_scheme() {
    assert!(callback_code(
        "bartleby://auth/callback?state=S&code=C",
        &attempt_with_state("S"),
        SignInCallback::WEB
    )
    .is_err());
}

#[test]
fn desktop_callback_rejects_web_link() {
    assert!(callback_code(
        "https://app.readbartleby.com/auth/callback?state=S&code=C",
        &attempt_with_state("S"),
        SignInCallback::DESKTOP
    )
    .is_err());
}

#[test]
fn web_callback_rejects_other_host_or_path() {
    for url in [
        "https://evil.example/auth/callback?state=S&code=C",
        "https://app.readbartleby.com/other?state=S&code=C",
        "https://app.readbartleby.com:8443/auth/callback?state=S&code=C",
        "https://user:pass@app.readbartleby.com/auth/callback?state=S&code=C",
    ] {
        assert!(
            callback_code(url, &attempt_with_state("S"), SignInCallback::WEB).is_err(),
            "{url}"
        );
    }
}

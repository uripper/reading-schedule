//! PKCE and callback checks shared by Google and email-link sign-in.
use base64::{engine::general_purpose::URL_SAFE_NO_PAD, Engine};
use reqwest::Url;
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use std::borrow::Cow;
use uuid::Uuid;

#[derive(Clone, Deserialize, Serialize)]
pub struct AuthAttempt {
    pub state: String,
    pub verifier: String,
}

impl AuthAttempt {
    pub fn new() -> Self {
        Self {
            state: Uuid::new_v4().to_string(),
            verifier: format!("{}{}", Uuid::new_v4().simple(), Uuid::new_v4().simple()),
        }
    }
}

impl Default for AuthAttempt {
    fn default() -> Self {
        Self::new()
    }
}

pub fn challenge(verifier: &str) -> String {
    URL_SAFE_NO_PAD.encode(Sha256::digest(verifier.as_bytes()))
}

/// Where a sign-in link returns to. The host that started sign-in is the only one that can
/// receive it: the desktop app gets a custom scheme, the web app gets its own page.
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct SignInCallback {
    pub base: Cow<'static, str>,
}

impl SignInCallback {
    pub const DESKTOP: Self = Self {
        base: Cow::Borrowed("bartleby://auth/callback"),
    };
    pub const WEB: Self = Self {
        base: Cow::Borrowed("https://app.readbartleby.com/auth/callback"),
    };

    /// Uses the current page origin for production, preview, and local sign-in.
    pub fn web(origin: &str) -> Result<Self, String> {
        let url = Url::parse(origin).map_err(|_| "The web origin is invalid.".to_string())?;
        validate_web_origin(&url, origin)?;
        Ok(Self {
            base: Cow::Owned(format!("{origin}/auth/callback")),
        })
    }
}

fn validate_web_origin(url: &Url, origin: &str) -> Result<(), String> {
    if !matches!(url.scheme(), "http" | "https") || url.origin().ascii_serialization() != origin {
        return Err("The web origin is invalid.".to_string());
    }
    Ok(())
}

pub fn redirect_url(callback: SignInCallback, state: &str) -> String {
    format!("{}?state={state}", callback.base)
}

/// Rejects foreign, replayed, or malformed links before exchanging the short-lived code.
pub fn callback_code(
    url: &str,
    attempt: &AuthAttempt,
    callback: SignInCallback,
) -> Result<String, String> {
    let parsed = Url::parse(url).map_err(|_| "The sign-in link is invalid.".to_string())?;
    let expected = Url::parse(callback.base.as_ref())
        .map_err(|_| "The sign-in link is invalid.".to_string())?;
    if parsed.scheme() != expected.scheme()
        || parsed.host_str() != expected.host_str()
        || parsed.path() != expected.path()
        || parsed.port() != expected.port()
        || !parsed.username().is_empty()
        || parsed.password().is_some()
    {
        return Err("The sign-in link is not for Bartleby.".to_string());
    }
    if let Some(error) = unique_param(&parsed, "error_description")? {
        return Err(format!("Sign-in failed: {error}"));
    }
    if unique_param(&parsed, "state")?.as_deref() != Some(attempt.state.as_str()) {
        return Err("This sign-in link is from another attempt or device.".to_string());
    }
    unique_param(&parsed, "code")?
        .filter(|value| !value.is_empty() && value.len() <= 1024)
        .ok_or_else(|| "The sign-in link has no authorization code.".to_string())
}

fn unique_param(url: &Url, name: &str) -> Result<Option<String>, String> {
    let mut values = url
        .query_pairs()
        .filter(|(key, _)| key == name)
        .map(|(_, value)| value.into_owned());
    let first = values.next();
    if values.next().is_some() {
        return Err(format!("The sign-in link has duplicate {name}."));
    }
    Ok(first)
}

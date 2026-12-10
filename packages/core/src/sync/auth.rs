//! Calls Supabase Auth from Rust so sign-in tokens never enter the web view.
use reqwest::Client;
use serde::Deserialize;
use serde_json::json;
use uuid::Uuid;

use super::auth_flow::{challenge, redirect_url, AuthAttempt, SignInCallback};
use super::session::{Session, StoredSession};

const URL_ENV: &str = "BARTLEBY_SUPABASE_URL";
const KEY_ENV: &str = "BARTLEBY_SUPABASE_PUBLISHABLE_KEY";

#[derive(Deserialize)]
struct AuthUser {
    id: String,
    email: String,
}

#[derive(Deserialize)]
struct AuthResponse {
    access_token: String,
    refresh_token: String,
    user: AuthUser,
}

/// Public Supabase project configuration and HTTP transport.
pub struct SupabaseClient {
    pub base_url: String,
    pub publishable_key: String,
    pub http: Client,
}

pub struct EmailLinkRequest<'a> {
    pub email: &'a str,
    pub attempt: &'a AuthAttempt,
    pub callback: SignInCallback,
}

struct PublicConfig {
    base_url: &'static str,
    publishable_key: &'static str,
}

impl SupabaseClient {
    /// Uses public values provided to the native build, never a service-role key.
    pub fn configured() -> Result<Self, String> {
        let config = configuration_values()?;
        Ok(Self {
            base_url: config.base_url.to_string(),
            publishable_key: config.publishable_key.to_string(),
            http: crate::https::client()?,
        })
    }

    /// Sends the existing Supabase email link back to the host's callback with a PKCE code.
    pub async fn request_email_link(&self, request: EmailLinkRequest<'_>) -> Result<(), String> {
        validate_email(request.email)?;
        let redirect = redirect_url(request.callback, &request.attempt.state);
        let endpoint = format!(
            "{}?redirect_to={}",
            self.endpoint("/auth/v1/otp"),
            urlencoding::encode(&redirect)
        );
        let response = self
            .http
            .post(endpoint)
            .header("apikey", &self.publishable_key)
            .json(&json!({
                "email": request.email,
                "create_user": true,
                "code_challenge": challenge(&request.attempt.verifier),
                "code_challenge_method": "s256"
            }))
            .send()
            .await
            .map_err(|_| "Unable to contact Supabase. Check your connection.".to_string())?;
        successful(response, "Unable to send the sign-in link")
            .await
            .map(|_| ())
    }

    pub fn google_authorize_url(&self, attempt: &AuthAttempt, callback: SignInCallback) -> String {
        let redirect = redirect_url(callback, &attempt.state);
        format!(
            "{}?provider=google&redirect_to={}&code_challenge={}&code_challenge_method=s256",
            self.endpoint("/auth/v1/authorize"),
            urlencoding::encode(&redirect),
            urlencoding::encode(&challenge(&attempt.verifier))
        )
    }

    /// Exchanges the short-lived callback code without exposing tokens to the web view.
    pub async fn exchange_code(
        &self,
        code: &str,
        attempt: &AuthAttempt,
    ) -> Result<Session, String> {
        let response = self
            .http
            .post(self.endpoint("/auth/v1/token?grant_type=pkce"))
            .header("apikey", &self.publishable_key)
            .json(&json!({"auth_code": code, "code_verifier": attempt.verifier}))
            .send()
            .await
            .map_err(|_| "Unable to contact Supabase. Check your connection.".to_string())?;
        let body = successful(response, "Unable to complete sign-in").await?;
        parse_session(&body)
    }

    /// Rotates a refresh token before using the Data API.
    pub async fn refresh(&self, account: &StoredSession) -> Result<Session, String> {
        let response = self
            .http
            .post(self.endpoint("/auth/v1/token?grant_type=refresh_token"))
            .header("apikey", &self.publishable_key)
            .json(&json!({"refresh_token": account.refresh_token}))
            .send()
            .await
            .map_err(|_| "Unable to refresh sign-in. Check your connection.".to_string())?;
        let body = successful(response, "Sign-in expired; sign in again").await?;
        let refreshed = parse_session(&body)?;
        check_account(&refreshed.account, account)?;
        Ok(refreshed)
    }

    pub fn endpoint(&self, path: &str) -> String {
        format!("{}{path}", self.base_url)
    }
}

fn configuration_values() -> Result<PublicConfig, String> {
    let base_url = option_env!("BARTLEBY_SUPABASE_URL")
        .unwrap_or_default()
        .trim_end_matches('/');
    let publishable_key = option_env!("BARTLEBY_SUPABASE_PUBLISHABLE_KEY").unwrap_or_default();
    if !base_url.starts_with("https://") || publishable_key.is_empty() {
        return Err(format!(
            "Sync is not configured. Set {URL_ENV} and {KEY_ENV} for the app build."
        ));
    }
    if !publishable_key.starts_with("sb_publishable_") {
        return Err("Sync requires a Supabase publishable key, never a secret key.".to_string());
    }
    Ok(PublicConfig {
        base_url,
        publishable_key,
    })
}

fn validate_email(email: &str) -> Result<(), String> {
    if !email.contains('@') || email.len() > 254 {
        return Err("Enter a valid email address.".to_string());
    }
    Ok(())
}

fn check_account(refreshed: &StoredSession, previous: &StoredSession) -> Result<(), String> {
    if refreshed.user_id != previous.user_id {
        return Err("The signed-in account changed. Sign in again before syncing.".to_string());
    }
    Ok(())
}

async fn successful(response: reqwest::Response, action: &str) -> Result<String, String> {
    let status = response.status();
    if !status.is_success() {
        return Err(format!("{action} (HTTP {}).", status.as_u16()));
    }
    response
        .text()
        .await
        .map_err(|_| format!("{action}: response could not be read."))
}

/// Validates the Auth response before any token is saved.
pub fn parse_session(body: &str) -> Result<Session, String> {
    let parsed: AuthResponse = serde_json::from_str(body)
        .map_err(|_| "Supabase returned an invalid sign-in response.".to_string())?;
    Uuid::parse_str(&parsed.user.id)
        .map_err(|_| "Supabase returned an invalid account ID.".to_string())?;
    if parsed.access_token.is_empty()
        || parsed.refresh_token.is_empty()
        || !parsed.user.email.contains('@')
    {
        return Err("Supabase returned an incomplete sign-in response.".to_string());
    }
    Ok(Session {
        account: StoredSession {
            user_id: parsed.user.id,
            email: parsed.user.email,
            refresh_token: parsed.refresh_token,
        },
        access_token: parsed.access_token,
    })
}

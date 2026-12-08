//! Calls Supabase Auth from Rust so sign-in tokens never enter the web view.
use reqwest::Client;
use serde::Deserialize;
use serde_json::json;
use uuid::Uuid;

use super::credentials::StoredSession;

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
            http: Client::new(),
        })
    }

    /// Sends a six-digit email code; the project email templates must use `{{ .Token }}`.
    pub async fn request_code(&self, email: &str) -> Result<(), String> {
        validate_email(email)?;
        let response = self
            .http
            .post(self.endpoint("/auth/v1/otp"))
            .header("apikey", &self.publishable_key)
            .json(&json!({"email": email, "create_user": true}))
            .send()
            .await
            .map_err(|_| "Unable to contact Supabase. Check your connection.".to_string())?;
        successful(response, "Unable to send the sign-in code")
            .await
            .map(|_| ())
    }

    /// Exchanges an email code for a session kept only in the OS keyring.
    pub async fn verify_code(&self, email: &str, code: &str) -> Result<StoredSession, String> {
        validate_code(code)?;
        let response = self
            .http
            .post(self.endpoint("/auth/v1/verify"))
            .header("apikey", &self.publishable_key)
            .json(&json!({"email": email, "token": code, "type": "email"}))
            .send()
            .await
            .map_err(|_| "Unable to contact Supabase. Check your connection.".to_string())?;
        let body = successful(response, "Unable to verify the sign-in code").await?;
        parse_session(&body)
    }

    /// Rotates a refresh token before using the Data API.
    pub async fn refresh(&self, session: &StoredSession) -> Result<StoredSession, String> {
        let response = self
            .http
            .post(self.endpoint("/auth/v1/token?grant_type=refresh_token"))
            .header("apikey", &self.publishable_key)
            .json(&json!({"refresh_token": session.refresh_token}))
            .send()
            .await
            .map_err(|_| "Unable to refresh sign-in. Check your connection.".to_string())?;
        let body = successful(response, "Sign-in expired; sign in again").await?;
        let refreshed = parse_session(&body)?;
        check_account(&refreshed, session)?;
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

fn validate_code(code: &str) -> Result<(), String> {
    if code.len() != 6 || !code.bytes().all(|byte| byte.is_ascii_digit()) {
        return Err("Enter the six-digit code from your email.".to_string());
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
pub fn parse_session(body: &str) -> Result<StoredSession, String> {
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
    Ok(StoredSession {
        user_id: parsed.user.id,
        email: parsed.user.email,
        access_token: parsed.access_token,
        refresh_token: parsed.refresh_token,
    })
}

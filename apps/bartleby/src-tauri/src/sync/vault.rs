//! Reads and conditionally writes the account's opaque Supabase vault.
use reqwest::{RequestBuilder, Response, StatusCode};
use serde::Deserialize;
use serde_json::json;

use super::auth::SupabaseClient;
use super::credentials::StoredSession;

/// One encrypted cloud copy; no reading content is present in this shape.
#[derive(Clone, Deserialize)]
pub struct VaultRow {
    pub version: u64,
    pub ciphertext: String,
}

/// Conditional upload of an already encrypted snapshot.
pub struct VaultWrite<'a> {
    pub expected_version: u64,
    pub ciphertext: &'a str,
}

impl SupabaseClient {
    /// RLS limits this read to the signed-in account.
    pub async fn fetch_vault(&self, session: &StoredSession) -> Result<Option<VaultRow>, String> {
        let path = format!(
            "/rest/v1/bartleby_vaults?user_id=eq.{}&select=version,ciphertext",
            session.user_id
        );
        let response = self
            .authorize(self.http.get(self.endpoint(&path)), session)
            .send()
            .await
            .map_err(|_| "Unable to download the cloud copy.".to_string())?;
        let body = response_body(response, "Unable to download the cloud copy").await?;
        parse_vault_rows(&body)
    }

    /// Returns the new version only if no other device uploaded first.
    pub async fn write_vault(
        &self,
        session: &StoredSession,
        upload: VaultWrite<'_>,
    ) -> Result<u64, String> {
        let request = self
            .http
            .post(self.endpoint("/rest/v1/rpc/bartleby_vault_write"))
            .json(&json!({"expected_version": upload.expected_version, "new_ciphertext": upload.ciphertext}));
        let response = self
            .authorize(request, session)
            .send()
            .await
            .map_err(|_| "Unable to upload the encrypted copy.".to_string())?;
        let body = response_body(response, "Unable to upload the encrypted copy").await?;
        serde_json::from_str(&body)
            .map_err(|_| "Supabase returned an invalid vault version.".to_string())
    }

    /// Deletes Bartleby's cloud copy without deleting the shared Auth account.
    pub async fn delete_vault(&self, session: &StoredSession) -> Result<(), String> {
        let request = self
            .http
            .post(self.endpoint("/rest/v1/rpc/bartleby_vault_delete"))
            .json(&json!({}));
        let response = self
            .authorize(request, session)
            .send()
            .await
            .map_err(|_| "Unable to delete Bartleby cloud data.".to_string())?;
        response_body(response, "Unable to delete Bartleby cloud data")
            .await
            .map(|_| ())
    }

    fn authorize(&self, request: RequestBuilder, session: &StoredSession) -> RequestBuilder {
        request
            .header("apikey", &self.publishable_key)
            .bearer_auth(&session.access_token)
    }
}

async fn response_body(response: Response, action: &str) -> Result<String, String> {
    let status = response.status();
    if !status.is_success() {
        return Err(failure_message(action, status));
    }
    response
        .text()
        .await
        .map_err(|_| format!("{action}: response could not be read."))
}

pub(super) fn failure_message(action: &str, status: StatusCode) -> String {
    if action == "Unable to upload the encrypted copy" && status == StatusCode::CONFLICT {
        return "Another device synced first. Sync again to combine the changes.".to_string();
    }
    format!("{action} (HTTP {}).", status.as_u16())
}

/// Validates the untrusted Data API response before decryption.
pub fn parse_vault_rows(body: &str) -> Result<Option<VaultRow>, String> {
    let rows: Vec<VaultRow> = serde_json::from_str(body)
        .map_err(|_| "Supabase returned an invalid vault list.".to_string())?;
    if rows.len() > 1 {
        return Err("Supabase returned more than one vault for this account.".to_string());
    }
    let row = rows.into_iter().next();
    if row
        .as_ref()
        .is_some_and(|value| value.version == 0 || value.ciphertext.is_empty())
    {
        return Err("Supabase returned an invalid encrypted vault.".to_string());
    }
    Ok(row)
}

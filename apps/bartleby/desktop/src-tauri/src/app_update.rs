//! Tells an Android reader about a newer release. Android has no in-app
//! updater, so the reader downloads the new APK and the system installs it.
use semver::Version;
use serde::{Deserialize, Serialize};

/// The release workflow publishes this manifest after every platform, Android included.
#[cfg(target_os = "android")]
const MANIFEST_URL: &str =
    "https://github.com/uripper/Bartleby/releases/latest/download/latest.json";
/// Long enough for a slow connection to fetch the small manifest; a stalled one gives up
/// so the next check can run.
#[cfg(target_os = "android")]
const MANIFEST_TIMEOUT: std::time::Duration = std::time::Duration::from_secs(30);
/// Every release names its APK the same, so this always reaches the newest one.
pub const APK_URL: &str =
    "https://github.com/uripper/Bartleby/releases/latest/download/Bartleby.apk";

/// A release newer than the one installed.
#[derive(Debug, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AvailableRelease {
    pub current_version: String,
    pub download_url: String,
    pub notes: String,
    pub version: String,
}

#[derive(Deserialize)]
struct ReleaseManifest {
    #[serde(default)]
    notes: String,
    version: String,
}

/// The published release, if it is newer than `installed`.
pub fn newer_release(
    installed: &Version,
    manifest_json: &str,
) -> Result<Option<AvailableRelease>, String> {
    let manifest: ReleaseManifest = serde_json::from_str(manifest_json)
        .map_err(|error| format!("Unreadable release manifest: {error}"))?;
    let published = Version::parse(&manifest.version)
        .map_err(|error| format!("Unreadable release version: {error}"))?;
    if published <= *installed {
        return Ok(None);
    }
    Ok(Some(AvailableRelease {
        current_version: installed.to_string(),
        download_url: APK_URL.to_owned(),
        notes: manifest.notes,
        version: manifest.version,
    }))
}

/// Fetches the published manifest and compares it with the installed release.
#[cfg(target_os = "android")]
pub async fn latest_release(installed: Version) -> Result<Option<AvailableRelease>, String> {
    let response = bartleby_core::https::client()?
        .get(MANIFEST_URL)
        .timeout(MANIFEST_TIMEOUT)
        .send()
        .await
        .and_then(reqwest::Response::error_for_status)
        .map_err(|error| format!("Unable to check for updates: {error}"))?;
    let body = response
        .text()
        .await
        .map_err(|error| format!("Unable to read the release manifest: {error}"))?;
    newer_release(&installed, &body)
}

#[cfg(test)]
#[path = "app_update_tests.rs"]
mod tests;

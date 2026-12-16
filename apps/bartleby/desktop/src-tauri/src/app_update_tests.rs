use super::{newer_release, AvailableRelease, APK_URL};
use semver::Version;

fn installed(version: &str) -> Version {
    Version::parse(version).expect("test version parses")
}

fn manifest(version: &str) -> String {
    format!(
        r#"{{"version":"{version}","notes":"Faster plans.","pub_date":"2026-12-10T00:00:00.000Z","platforms":{{}}}}"#
    )
}

#[test]
fn a_newer_release_is_offered_with_its_notes_and_the_apk_link() {
    assert_eq!(
        newer_release(&installed("0.5.2-alpha"), &manifest("0.5.3-alpha")),
        Ok(Some(AvailableRelease {
            current_version: "0.5.2-alpha".to_owned(),
            download_url: APK_URL.to_owned(),
            notes: "Faster plans.".to_owned(),
            version: "0.5.3-alpha".to_owned(),
        }))
    );
}

#[test]
fn the_installed_release_is_not_offered() {
    assert_eq!(
        newer_release(&installed("0.5.2-alpha"), &manifest("0.5.2-alpha")),
        Ok(None)
    );
}

#[test]
fn an_older_release_is_not_offered() {
    assert_eq!(
        newer_release(&installed("0.5.10-alpha"), &manifest("0.5.9-alpha")),
        Ok(None)
    );
}

#[test]
fn a_full_release_is_newer_than_its_alpha() {
    assert!(matches!(
        newer_release(&installed("0.6.0-alpha"), &manifest("0.6.0")),
        Ok(Some(_))
    ));
}

#[test]
fn a_manifest_without_notes_still_offers_the_release() {
    assert!(matches!(
        newer_release(&installed("0.5.2-alpha"), r#"{"version":"0.5.3-alpha"}"#),
        Ok(Some(AvailableRelease { notes, .. })) if notes.is_empty()
    ));
}

#[test]
fn an_unreadable_manifest_is_an_error() {
    assert!(newer_release(&installed("0.5.2-alpha"), "not json").is_err());
    assert!(newer_release(&installed("0.5.2-alpha"), &manifest("latest")).is_err());
}

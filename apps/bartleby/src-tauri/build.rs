use std::env;
use std::fs;
use std::io::{self, Write};

const LOCAL_CONFIG: &str = "../.env.local";
const CONFIG_KEYS: &[&str] = &["BARTLEBY_SUPABASE_URL", "BARTLEBY_SUPABASE_PUBLISHABLE_KEY"];

fn main() {
    writeln!(io::stdout().lock(), "cargo:rerun-if-changed=icons")
        .expect("failed to register icon files as Cargo build inputs");
    writeln!(io::stdout().lock(), "cargo:rerun-if-changed={LOCAL_CONFIG}")
        .expect("failed to watch local sync configuration");
    configure_public_sync_values();
    tauri_build::build()
}

fn configure_public_sync_values() {
    let local = fs::read_to_string(LOCAL_CONFIG).unwrap_or_default();
    for key in CONFIG_KEYS {
        configure_key(key, &local);
    }
}

fn configure_key(key: &str, local: &str) {
    let value = env::var(key).ok().or_else(|| local_value(local, key));
    let Some(value) = value else {
        return;
    };
    assert!(
        !value.contains(['\n', '\r']),
        "Sync configuration contains a newline."
    );
    validate_public_key(key, &value);
    writeln!(io::stdout().lock(), "cargo:rustc-env={key}={value}")
        .expect("failed to configure public sync value");
}

fn validate_public_key(key: &str, value: &str) {
    if key == "BARTLEBY_SUPABASE_PUBLISHABLE_KEY" {
        assert!(
            value.starts_with("sb_publishable_"),
            "Only a public Supabase publishable key may be embedded."
        );
    }
}

fn local_value(contents: &str, key: &str) -> Option<String> {
    contents
        .lines()
        .filter_map(|line| line.split_once('='))
        .find(|(name, _)| name.trim() == key)
        .map(|(_, value)| value.trim().to_string())
}

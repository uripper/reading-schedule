//! One place to start HTTPS clients, so every platform trusts certificates correctly.
use reqwest::{Client, ClientBuilder};

/// Browsers own certificate checks, proxies, and request timeouts, so the browser client
/// takes no configuration. Native clients trust the platform roots (bundled ones on Android).
#[cfg(not(target_arch = "wasm32"))]
#[allow(clippy::disallowed_methods)]
pub fn client_builder() -> ClientBuilder {
    let builder = Client::builder();
    #[cfg(target_os = "android")]
    let builder = builder.tls_certs_only(bundled_roots());
    builder
}

#[cfg(target_arch = "wasm32")]
#[allow(clippy::disallowed_methods)]
pub fn client_builder() -> ClientBuilder {
    Client::builder()
}

#[cfg(not(target_arch = "wasm32"))]
pub fn client() -> Result<Client, String> {
    client_builder()
        .build()
        .map_err(|error| format!("Unable to start a secure connection: {error}"))
}

#[cfg(target_arch = "wasm32")]
#[allow(clippy::disallowed_methods)]
pub fn client() -> Result<Client, String> {
    Ok(Client::new())
}

/// reqwest's default certificate check panics on Android without Java setup code.
#[cfg(any(target_os = "android", test))]
fn bundled_roots() -> impl Iterator<Item = reqwest::Certificate> {
    webpki_root_certs::TLS_SERVER_ROOT_CERTS
        .iter()
        .filter_map(|root| reqwest::Certificate::from_der(root).ok())
}

#[cfg(test)]
mod tests {
    use super::{bundled_roots, client_builder};

    #[test]
    fn the_android_certificates_start_a_client() {
        assert!(bundled_roots().count() > 0);
        assert!(client_builder()
            .tls_certs_only(bundled_roots())
            .build()
            .is_ok());
    }
}

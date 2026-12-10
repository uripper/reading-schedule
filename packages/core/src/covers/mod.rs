//! Cover images: shrinking uploads and downloads to the stored size, and the data URLs the
//! browser host keeps them in.
use base64::Engine;

mod data_url;
mod normalization;
mod remote;
#[cfg(test)]
mod tests;

pub use data_url::{bytes_match_cover_extension, parse_cover_data_url};
pub use normalization::{
    normalize_cover_bytes, shrink_cover, NormalizedCoverAsset, COVER_MAX_HEIGHT_PX,
    COVER_MAX_WIDTH_PX, NORMALIZED_COVER_EXTENSION,
};
pub use remote::{
    fetch_remote_cover, parsed_http_cover_url, redirected_cover_url, COVER_NETWORK_TIMEOUT,
};

/// Wraps a shrunk cover in a `data:image/jpeg;base64,...` URL.
pub fn cover_data_url(shrunk_cover: &[u8]) -> String {
    let encoded = base64::engine::general_purpose::STANDARD.encode(shrunk_cover);
    format!("data:image/jpeg;base64,{encoded}")
}

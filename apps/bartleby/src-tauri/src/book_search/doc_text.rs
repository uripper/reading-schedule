//! Normalized text of one search result, prepared once for scoring.
//!
//! A result is scored by the query scorer and by every title/author
//! candidate, and once more through its edition view. Each of those used to
//! normalize the title and every author name again. Authors are now prepared
//! once per result and shared, since an edition view changes only the title.

use super::{
    models::{author_names, primary_author, SearchDoc},
    scoring::normalize_search_text,
    token_match::{folded_tokens, folded_tokens_match, FoldedToken},
};

/// One credited name, normalized and split into folded tokens.
pub struct AuthorName {
    pub norm: String,
    pub tokens: Vec<FoldedToken>,
}

/// Every credited name of a result: the primary author, then alternatives.
pub struct DocAuthors {
    pub names: Vec<AuthorName>,
    pub primary_norm: String,
}

/// One way of reading a result: its metadata, a normalized title, and its authors.
#[derive(Clone, Copy)]
pub struct DocView<'a> {
    pub authors: &'a DocAuthors,
    pub doc: &'a SearchDoc,
    pub title_norm: &'a str,
}

impl AuthorName {
    /// Whether any token of this name is a spelling of `token`.
    pub fn has_token(&self, token: &FoldedToken) -> bool {
        self.tokens
            .iter()
            .any(|author_token| folded_tokens_match(author_token, token))
    }
}

impl DocAuthors {
    pub fn new(doc: &SearchDoc) -> Self {
        Self {
            names: author_names(doc).map(author_name).collect(),
            primary_norm: normalize_search_text(&primary_author(doc)),
        }
    }

    /// Tokens of every credited name, in order.
    pub fn tokens(&self) -> impl Iterator<Item = &FoldedToken> {
        self.names.iter().flat_map(|name| name.tokens.iter())
    }
}

fn author_name(name: &str) -> AuthorName {
    let norm = normalize_search_text(name);
    AuthorName {
        tokens: folded_tokens(&norm),
        norm,
    }
}

/// Normalizes a result's own title, or empty text when it has none.
pub fn doc_title_norm(doc: &SearchDoc) -> String {
    normalize_search_text(doc.title.as_deref().unwrap_or_default())
}

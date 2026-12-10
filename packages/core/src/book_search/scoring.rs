//! Scores a search result against the query by title, authors and metadata.
//!
//! The query is prepared once per search (`PreparedQuery`) and each result's
//! author text once per result (`DocAuthors`), so scoring a result only
//! compares prepared pieces.

use super::{
    doc_text::{AuthorName, DocAuthors, DocView},
    models::SearchDoc,
    token_match::{folded_tokens, folded_tokens_match, FoldedToken},
};

const OPEN_LIBRARY_LANGUAGE_ENGLISH: &str = "eng";
const SCORE_EXACT_TITLE: i64 = 960;
const SCORE_PREFIX_TITLE: i64 = 360;
const SCORE_CONTAINS_TITLE: i64 = 240;
const SCORE_TOKEN_PREFIX: i64 = 40;
const SCORE_TOKEN_CONTAINS: i64 = 20;
const SCORE_TOKEN_AUTHOR: i64 = 12;
const SCORE_AUTHOR_EXACT: i64 = 950;
const SCORE_AUTHOR_ALL_TOKENS: i64 = 650;
const SCORE_AUTHOR_PARTIAL_TOKEN: i64 = 45;
const SCORE_ENGLISH_LANGUAGE: i64 = 45;
const SCORE_HAS_PAGE_COUNT: i64 = 5;
const SCORE_MAX_EDITION_COUNT: i64 = 20;

pub(crate) fn normalize_search_text(value: &str) -> String {
    let mut out = String::new();
    let mut last_was_space = true;
    for character in value.chars().flat_map(char::to_lowercase) {
        apply_normalized_character(&mut out, &mut last_was_space, character);
    }
    out.trim().to_string()
}

fn apply_normalized_character(out: &mut String, last_was_space: &mut bool, character: char) {
    if character.is_alphanumeric() {
        out.push(character);
        *last_was_space = false;
        return;
    }
    if !*last_was_space {
        out.push(' ');
        *last_was_space = true;
    }
}

/// The query normalized once, with its words folded once.
pub struct PreparedQuery {
    pub(super) norm: String,
    pub(super) tokens: Vec<FoldedToken>,
}

impl PreparedQuery {
    pub fn new(query: &str) -> Self {
        let norm = normalize_search_text(query);
        Self {
            tokens: folded_tokens(&norm),
            norm,
        }
    }
}

fn has_english_language(doc: &SearchDoc) -> bool {
    match doc.language.as_ref() {
        Some(languages) => languages.iter().any(|code| {
            let normalized = code.trim().to_lowercase();
            normalized == OPEN_LIBRARY_LANGUAGE_ENGLISH || normalized.ends_with("/eng")
        }),
        None => false,
    }
}

fn base_title_score(title_norm: &str, query_norm: &str) -> i64 {
    let mut score = 0;
    if title_norm == query_norm {
        score += SCORE_EXACT_TITLE;
    }
    if title_norm.starts_with(query_norm) {
        score += SCORE_PREFIX_TITLE;
    }
    if title_norm.contains(query_norm) {
        score += SCORE_CONTAINS_TITLE;
    }
    score
}

fn author_contains_token(authors: &DocAuthors, token: &FoldedToken) -> bool {
    if authors.primary_norm.contains(token.raw()) {
        return true;
    }
    authors
        .tokens()
        .any(|author_token| folded_tokens_match(author_token, token))
}

fn token_match_score(view: DocView<'_>, token: &FoldedToken) -> i64 {
    if view.title_norm.starts_with(token.raw()) {
        return SCORE_TOKEN_PREFIX;
    }
    let mut score = 0;
    if view.title_norm.contains(token.raw()) {
        score += SCORE_TOKEN_CONTAINS;
    }
    if author_contains_token(view.authors, token) {
        score += SCORE_TOKEN_AUTHOR;
    }
    score
}

fn token_score(view: DocView<'_>, tokens: &[FoldedToken]) -> i64 {
    tokens
        .iter()
        .fold(0, |score, token| score + token_match_score(view, token))
}

fn score_matched_tokens(matched_count: usize, token_count: usize) -> i64 {
    if matched_count >= token_count {
        return SCORE_AUTHOR_ALL_TOKENS + (matched_count as i64 * SCORE_AUTHOR_PARTIAL_TOKEN);
    }
    matched_count as i64 * SCORE_AUTHOR_PARTIAL_TOKEN
}

fn author_match_score(name: &AuthorName, query: &PreparedQuery) -> i64 {
    let tokens = &query.tokens;
    if name.norm.is_empty() || query.norm.is_empty() || tokens.is_empty() {
        return 0;
    }
    if name.norm == query.norm {
        return SCORE_AUTHOR_EXACT;
    }
    if name.tokens.is_empty() {
        return 0;
    }
    let matched_count = tokens.iter().filter(|token| name.has_token(token)).count();
    let minimum_matches = if tokens.len() >= 2 { 2 } else { 1 };
    if matched_count < minimum_matches {
        return 0;
    }
    score_matched_tokens(matched_count, tokens.len())
}

fn metadata_score(doc: &SearchDoc) -> i64 {
    let mut score = 0;
    if has_english_language(doc) {
        score += SCORE_ENGLISH_LANGUAGE;
    }
    if doc.number_of_pages_median.unwrap_or_default() > 0 {
        score += SCORE_HAS_PAGE_COUNT;
    }
    let edition_count = doc.edition_count.unwrap_or_default();
    if edition_count > 0 {
        score += edition_count.min(SCORE_MAX_EDITION_COUNT);
    }
    score
}

fn best_author_match_score(authors: &DocAuthors, query: &PreparedQuery) -> i64 {
    authors
        .names
        .iter()
        .map(|name| author_match_score(name, query))
        .max()
        .unwrap_or_default()
}

fn author_only_score(view: DocView<'_>, query: &PreparedQuery) -> i64 {
    let author_score = best_author_match_score(view.authors, query);
    if author_score <= 0 {
        return 0;
    }
    author_score + metadata_score(view.doc)
}

pub fn score_view(view: DocView<'_>, query: &PreparedQuery, author_only: bool) -> i64 {
    if author_only {
        return author_only_score(view, query);
    }
    let text_score =
        base_title_score(view.title_norm, &query.norm) + token_score(view, &query.tokens);
    if view.title_norm.is_empty() && text_score <= 0 {
        return 0;
    }
    text_score + metadata_score(view.doc)
}

#[cfg(test)]
#[path = "scoring_tests.rs"]
mod tests;

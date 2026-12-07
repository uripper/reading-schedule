//! Name-token comparison with each token folded once.
//!
//! Ranking compares every query token with every author token of every
//! search result. Folding both tokens (and building both consonant skeletons)
//! inside each comparison repeated the same work many times over, so a
//! `FoldedToken` folds once when it is created and builds its skeleton only
//! the first time a comparison gets that far.

use std::cell::OnceCell;

use super::transliteration::{
    folded_token, transliteration_key, within_edit_distance, MIN_SKELETON_LENGTH,
};

const MAX_EDIT_DISTANCE_DIVISOR: usize = 3;

/// A name token with its folded spelling and, once needed, its skeleton.
#[derive(Clone, Debug)]
pub struct FoldedToken {
    folded: String,
    key: OnceCell<String>,
    raw: String,
}

impl FoldedToken {
    pub fn new(token: &str) -> Self {
        Self {
            folded: folded_token(token),
            key: OnceCell::new(),
            raw: token.to_string(),
        }
    }

    pub fn raw(&self) -> &str {
        &self.raw
    }

    fn key(&self) -> &str {
        self.key.get_or_init(|| transliteration_key(&self.folded))
    }
}

/// Tokens are the same token when they are spelled the same; the cached
/// skeleton is derived data and never affects equality.
impl PartialEq for FoldedToken {
    fn eq(&self, other: &Self) -> bool {
        self.raw == other.raw
    }
}

impl Eq for FoldedToken {}

/// Folds each whitespace-separated word of already normalized text.
pub fn folded_tokens(normalized: &str) -> Vec<FoldedToken> {
    normalized
        .split_whitespace()
        .map(FoldedToken::new)
        .collect()
}

/// Returns whether two name tokens are spellings of the same name.
///
/// Tokens that still differ after folding must share a consonant skeleton and
/// be close spellings: short skeletons collide (`markham` and `murakamy` both
/// reduce to `mrkm`), so the edit distance may be at most a third of the longer
/// folded spelling.
pub fn folded_tokens_match(left: &FoldedToken, right: &FoldedToken) -> bool {
    if left.raw == right.raw {
        return true;
    }
    if left.folded.is_empty() || right.folded.is_empty() {
        return false;
    }
    if left.folded == right.folded {
        return true;
    }
    skeletons_match(left, right) && is_close_spelling(&left.folded, &right.folded)
}

/// Compares two raw tokens; fold them once with `FoldedToken` when comparing many.
pub fn tokens_match(left: &str, right: &str) -> bool {
    folded_tokens_match(&FoldedToken::new(left), &FoldedToken::new(right))
}

fn skeletons_match(left: &FoldedToken, right: &FoldedToken) -> bool {
    let left_key = left.key();
    left_key.len() >= MIN_SKELETON_LENGTH && left_key == right.key()
}

fn is_close_spelling(left_folded: &str, right_folded: &str) -> bool {
    let longest = left_folded.len().max(right_folded.len());
    within_edit_distance(
        left_folded,
        right_folded,
        longest.div_ceil(MAX_EDIT_DISTANCE_DIVISOR),
    )
}

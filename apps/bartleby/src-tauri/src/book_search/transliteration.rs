//! Deterministic folding used to compare transliterated name tokens.
//!
//! Tokens are first folded to lowercase ASCII (Latin diacritics stripped,
//! Cyrillic romanized, modifier marks dropped). Tokens that still differ are
//! compared by a consonant skeleton that ignores the vowel and digraph choices
//! transliteration schemes disagree on (`Dostoevsky`, `Dostoyevsky`,
//! `Dostojewski` and `Достоевский` all share the skeleton `dstvsk`).
//! Comparing two tokens with these pieces lives in `token_match`.

pub const MIN_SKELETON_LENGTH: usize = 4;
const SKELETON_VOWELS: &str = "aeiouyj";
const SKELETON_REWRITES: &[(&str, &str)] = &[
    ("tz", "ts"),
    ("tch", "ch"),
    ("sch", "sh"),
    ("zh", "z"),
    ("kh", "k"),
    ("ck", "k"),
    ("ph", "f"),
    ("ff", "v"),
    ("w", "v"),
    ("x", "ks"),
];
const LATIN_FOLDS: &[(&str, &str)] = &[
    ("àáâãäåāăą", "a"),
    ("çćĉċč", "c"),
    ("ďđ", "d"),
    ("èéêëēĕėęě", "e"),
    ("ĝğġģ", "g"),
    ("ìíîïĩīĭįı", "i"),
    ("ĵ", "j"),
    ("ķ", "k"),
    ("ĺļľŀł", "l"),
    ("ñńņňŉ", "n"),
    ("òóôõöøōŏő", "o"),
    ("ŕŗř", "r"),
    ("śŝşš", "s"),
    ("ţťŧ", "t"),
    ("ùúûüũūŭůűų", "u"),
    ("ýÿŷ", "y"),
    ("źżž", "z"),
    ("ß", "ss"),
    ("æ", "ae"),
    ("œ", "oe"),
];
const CYRILLIC_FOLDS: &[(char, &str)] = &[
    ('а', "a"),
    ('б', "b"),
    ('в', "v"),
    ('г', "g"),
    ('д', "d"),
    ('е', "e"),
    ('ё', "e"),
    ('ж', "zh"),
    ('з', "z"),
    ('и', "i"),
    ('й', "y"),
    ('к', "k"),
    ('л', "l"),
    ('м', "m"),
    ('н', "n"),
    ('о', "o"),
    ('п', "p"),
    ('р', "r"),
    ('с', "s"),
    ('т', "t"),
    ('у', "u"),
    ('ф', "f"),
    ('х', "kh"),
    ('ц', "ts"),
    ('ч', "ch"),
    ('ш', "sh"),
    ('щ', "shch"),
    ('ы', "y"),
    ('э', "e"),
    ('ю', "yu"),
    ('я', "ya"),
];

/// Folds one token to lowercase ASCII letters and digits.
pub fn folded_token(token: &str) -> String {
    let mut folded = String::new();
    for character in token.chars().flat_map(char::to_lowercase) {
        push_folded_character(&mut folded, character);
    }
    folded
}

/// Builds the consonant skeleton used for loose transliteration matching.
pub fn transliteration_key(token: &str) -> String {
    // The rewrites run in order and later ones see earlier output (`tzch`
    // becomes `tsch`, then `tsh`), so they stay separate passes; a pass is
    // skipped when its pattern is absent, which most are for any one name.
    let folded = SKELETON_REWRITES
        .iter()
        .fold(folded_token(token), |text, (from, to)| {
            rewrite(text, from, to)
        });
    let mut characters = folded.chars();
    let Some(first) = characters.next() else {
        return String::new();
    };
    let mut key = String::from(first);
    for character in characters.filter(|character| !SKELETON_VOWELS.contains(*character)) {
        push_distinct(&mut key, character);
    }
    key
}

/// Replaces every `from` with `to`, reusing the text when there is none.
fn rewrite(text: String, from: &str, to: &str) -> String {
    if text.contains(from) {
        return text.replace(from, to);
    }
    text
}

fn push_distinct(key: &mut String, character: char) {
    if !key.ends_with(character) {
        key.push(character);
    }
}

/// Returns whether a skeleton is long enough to be trusted for matching.
pub fn has_reliable_key(token: &str) -> bool {
    transliteration_key(token).len() >= MIN_SKELETON_LENGTH
}

/// Edit distance rows, reused across the whole comparison instead of one
/// allocation per row.
struct DistanceRows {
    current: Vec<usize>,
    previous: Vec<usize>,
}

/// Returns whether two strings are at most `max_distance` single-character
/// edits apart. It answers early: strings whose lengths differ by more than
/// the limit can never be close, and once every entry in a row exceeds the
/// limit, no later row can come back under it.
pub fn within_edit_distance(left: &str, right: &str, max_distance: usize) -> bool {
    let right_chars = right.chars().collect::<Vec<_>>();
    if left.chars().count().abs_diff(right_chars.len()) > max_distance {
        return false;
    }
    let mut rows = DistanceRows {
        current: vec![0; right_chars.len() + 1],
        previous: (0..=right_chars.len()).collect(),
    };
    left.chars()
        .enumerate()
        .all(|left_entry| next_distance_row(&mut rows, left_entry, &right_chars) <= max_distance)
        && rows.previous[right_chars.len()] <= max_distance
}

/// Fills the next row into `rows.previous` and returns its smallest entry.
fn next_distance_row(rows: &mut DistanceRows, left: (usize, char), right_chars: &[char]) -> usize {
    let (left_index, left_char) = left;
    rows.current[0] = left_index + 1;
    for (right_index, right_char) in right_chars.iter().enumerate() {
        let substitution = rows.previous[right_index] + usize::from(left_char != *right_char);
        let insertion = rows.current[right_index] + 1;
        let deletion = rows.previous[right_index + 1] + 1;
        rows.current[right_index + 1] = substitution.min(insertion).min(deletion);
    }
    std::mem::swap(&mut rows.previous, &mut rows.current);
    rows.previous.iter().copied().min().unwrap_or_default()
}

fn push_folded_character(folded: &mut String, character: char) {
    if character.is_ascii_alphanumeric() {
        folded.push(character);
        return;
    }
    if let Some(replacement) = folded_replacement(character) {
        folded.push_str(replacement);
    }
}

fn folded_replacement(character: char) -> Option<&'static str> {
    if let Some((_, replacement)) = CYRILLIC_FOLDS.iter().find(|(from, _)| *from == character) {
        return Some(replacement);
    }
    LATIN_FOLDS
        .iter()
        .find(|(from, _)| from.contains(character))
        .map(|(_, replacement)| *replacement)
}

#[cfg(test)]
#[path = "transliteration_tests.rs"]
mod tests;

use super::{folded_token, transliteration_key, within_edit_distance};
use crate::book_search::token_match::tokens_match;

#[test]
fn folded_token_strips_diacritics_and_modifier_marks() {
    assert_eq!(folded_token("Gogolʹ"), "gogol");
    assert_eq!(folded_token("Søren"), "soren");
    assert_eq!(folded_token("Dostoïeffsky"), "dostoieffsky");
}

#[test]
fn folded_token_romanizes_cyrillic() {
    assert_eq!(folded_token("Чехов"), "chekhov");
    assert_eq!(folded_token("Пушкин"), "pushkin");
}

#[test]
fn transliteration_variants_share_a_skeleton() {
    let expected = transliteration_key("Dostoevsky");
    for variant in ["Doestoevsky", "Dostoyevsky", "Dostojewski", "Достоевский"] {
        assert_eq!(transliteration_key(variant), expected, "{variant}");
    }
}

#[test]
fn tokens_match_accepts_known_alias_pairs() {
    assert!(tokens_match("dostoevsky", "doestoevsky"));
    assert!(tokens_match("tolstoy", "tolstoi"));
    assert!(tokens_match("chekhov", "Чехов"));
    assert!(tokens_match("nietzsche", "nietzche"));
    assert!(tokens_match("kierkegaard", "kirkegaard"));
    assert!(tokens_match("dostoevsky", "Dostojewski"));
    assert!(tokens_match("dostoevsky", "Достоевский"));
    assert!(tokens_match("dostoevsky", "Dostoïeffsky"));
    assert!(tokens_match("solzenitsin", "Solzhenitsyn"));
}

#[test]
fn tokens_match_rejects_distant_spellings_with_shared_skeletons() {
    assert!(tokens_match("doestoevsky", "Dostoievski"));
    assert!(!tokens_match("murakamy", "Markham"));
}

#[test]
fn edit_distance_limit_counts_single_character_edits() {
    assert!(within_edit_distance("doestoevsky", "dostoevsky", 1));
    assert!(!within_edit_distance("doestoevsky", "dostoevsky", 0));
    assert!(within_edit_distance("tolstoy", "tolstoy", 0));
    assert!(within_edit_distance("", "abc", 3));
    assert!(!within_edit_distance("", "abc", 2));
    assert!(!within_edit_distance("kitten", "sitting", 2));
    assert!(within_edit_distance("kitten", "sitting", 3));
}

#[test]
fn edit_distance_limit_matches_the_full_distance() {
    let words = [
        "",
        "a",
        "ab",
        "ba",
        "abc",
        "dostoevsky",
        "dostojewski",
        "tolstoi",
        "tolstoy",
        "gogol",
        "gail",
        "ssssss",
        "sitting",
        "kitten",
    ];
    let pairs = words
        .iter()
        .flat_map(|left| words.iter().map(move |right| (*left, *right)));
    let cases = pairs.flat_map(|(left, right)| {
        let distance = full_edit_distance(left, right);
        (0..=distance + 1).map(move |limit| (left, right, limit, distance <= limit))
    });
    for (left, right, limit, expected) in cases {
        assert_eq!(
            within_edit_distance(left, right, limit),
            expected,
            "{left} {right} {limit}"
        );
    }
}

#[test]
fn skipping_absent_rewrites_keeps_chained_rewrites() {
    assert_eq!(transliteration_key("tzch"), "tsh");
    assert_eq!(transliteration_key("wexler"), "vkslr");
}

/// Textbook dynamic-programming distance, kept as the reference.
fn full_edit_distance(left: &str, right: &str) -> usize {
    let right_chars = right.chars().collect::<Vec<_>>();
    let mut previous = (0..=right_chars.len()).collect::<Vec<_>>();
    for (left_index, left_char) in left.chars().enumerate() {
        previous = next_edit_distance_row(&previous, &right_chars, (left_index, left_char));
    }
    previous[right_chars.len()]
}

fn next_edit_distance_row(
    previous: &[usize],
    right_chars: &[char],
    left: (usize, char),
) -> Vec<usize> {
    let mut current = vec![left.0 + 1];
    for (right_index, right_char) in right_chars.iter().enumerate() {
        let substitution = previous[right_index] + usize::from(left.1 != *right_char);
        current.push(
            substitution
                .min(current[right_index] + 1)
                .min(previous[right_index + 1] + 1),
        );
    }
    current
}

#[test]
fn tokens_match_rejects_short_or_unrelated_skeletons() {
    assert!(!tokens_match("gail", "gogol"));
    assert!(!tokens_match("orwell", "tolstoy"));
    assert!(!tokens_match("", "tolstoy"));
}

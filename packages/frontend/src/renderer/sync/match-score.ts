/** Scores normalized book titles for spelling and subtitle differences. */
import type { PreparedSyncText } from "@reading-schedule/contracts";

const IGNORED_WORDS = new Set(["a", "an", "and", "the"]);
const GRAM_LENGTH = 2;
const DICE_MULTIPLIER = 2;
const CONTAINED_WORD_SCORE = 0.9;
const MIN_SHARED_WORDS = 2;
const MIN_SIGNIFICANT_WORD_LENGTH = 4;
const EDITION_WORDS = new Set([
    "edition",
    "illustrated",
    "volume",
    "book",
    "novel",
]);

/** Treats punctuation, accents, and common connecting words consistently. */
export function normalizeSyncTitle(value: string): string {
    return value
        .normalize("NFKD")
        .replace(/\p{M}/gu, "")
        .toLowerCase()
        .replace(/[^\p{L}\p{N}]+/gu, " ")
        .trim()
        .split(/\s+/)
        .filter((word) => !IGNORED_WORDS.has(word))
        .join(" ");
}

/** Collects adjacent character pairs for typo-tolerant Dice similarity. */
function characterGrams(value: string): Set<string> {
    const GRAMS = new Set<string>();
    for (let index = 0; index <= value.length - GRAM_LENGTH; index += 1) {
        GRAMS.add(value.slice(index, index + GRAM_LENGTH));
    }
    return GRAMS;
}

/** Builds the scoring sets for text already passed through `normalizeSyncTitle`. */
export function prepareSyncText(normalized: string): PreparedSyncText {
    return {
        grams: characterGrams(normalized),
        text: normalized,
        words: new Set(normalized.split(" ")),
    };
}

/** Counts members of `left` that are also in `right`. */
function sharedCount(
    left: ReadonlySet<string>,
    right: ReadonlySet<string>,
): number {
    let count = 0;
    for (const MEMBER of left) {
        if (right.has(MEMBER)) {
            count += 1;
        }
    }
    return count;
}

/** Scores shared terms, favoring titles that differ only by subtitles or editions. */
function wordSimilarity(
    query: ReadonlySet<string>,
    candidate: ReadonlySet<string>,
): number {
    const COMMON = sharedCount(query, candidate);
    const DICE = (COMMON * DICE_MULTIPLIER) / (query.size + candidate.size);
    if (COMMON < MIN_SHARED_WORDS && !singleTitleContained(query, candidate)) {
        return DICE;
    }
    return Math.max(
        DICE,
        (CONTAINED_WORD_SCORE * COMMON) / Math.min(query.size, candidate.size),
    );
}

/** Allows a distinctive one-word title to match an edition subtitle. */
function singleTitleContained(
    query: ReadonlySet<string>,
    candidate: ReadonlySet<string>,
): boolean {
    if (Math.min(query.size, candidate.size) !== 1) {
        return false;
    }
    return [...query].some(
        (word) =>
            candidate.has(word) &&
            word.length >= MIN_SIGNIFICANT_WORD_LENGTH &&
            !EDITION_WORDS.has(word),
    );
}

/** Combines word overlap with character similarity for misspellings and transpositions. */
export function preparedSyncSimilarity(
    query: PreparedSyncText,
    candidate: PreparedSyncText,
): number {
    if (query.text === "" || candidate.text === "") {
        return 0;
    }
    if (query.text === candidate.text) {
        return 1;
    }
    const COMMON = sharedCount(query.grams, candidate.grams);
    const TOTAL = query.grams.size + candidate.grams.size;
    return Math.max(
        (COMMON * DICE_MULTIPLIER) / Math.max(TOTAL, 1),
        wordSimilarity(query.words, candidate.words),
    );
}

/** Scores two normalized titles; prepare texts first when scoring one against many. */
export function syncTitleSimilarity(query: string, candidate: string): number {
    return preparedSyncSimilarity(
        prepareSyncText(query),
        prepareSyncText(candidate),
    );
}

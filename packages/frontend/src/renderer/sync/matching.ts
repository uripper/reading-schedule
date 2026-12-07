/** Ranks local library titles without network requests or fuzzy-search dependencies. */
import type {
    Book,
    IndexedSyncBook,
    PreparedSyncText,
    SyncLibraryIndex,
    SyncLibraryMatch,
    SyncRecord,
    SyncReviewEntry,
} from "@reading-schedule/contracts";

import {
    blendAuthorScore,
    byAuthorAgreement,
    isClearTitleChoice,
    preparedAuthorNames,
    preparedAuthorSimilarity,
} from "./author-match.ts";
import { syncLibraryIndex, syncSourceKey } from "./library-index.ts";
import {
    normalizeSyncTitle,
    prepareSyncText,
    preparedSyncSimilarity,
} from "./match-score.ts";

const MIN_SEARCH_SCORE = 0.2;
const MIN_SUGGESTION_SCORE = 0.45;
const CLEAR_MATCH_SCORE = 0.7;
const CLEAR_MATCH_MARGIN = 0.08;
const MAX_SUGGESTIONS = 5;

// audit-allow-local-types: Private options for one ranking call.
interface RankOptions {
    author?: string;
    manual?: boolean;
}

/** Manual searching accepts partial titles and author names in addition to fuzzy terms. */
function libraryScore(
    query: PreparedSyncText,
    entry: IndexedSyncBook,
    manual: boolean,
): number {
    if (!manual) {
        return preparedSyncSimilarity(query, entry.title);
    }
    if (
        query.text !== "" &&
        (entry.title.text.includes(query.text) ||
            entry.authorText.text.includes(query.text))
    ) {
        return 1;
    }
    return Math.max(
        preparedSyncSimilarity(query, entry.title),
        preparedSyncSimilarity(query, entry.authorText),
    );
}

/** Ranks prepared library books; the query and author are prepared once, not per book. */
function rankIndexedLibrary(
    query: string,
    index: SyncLibraryIndex,
    options: RankOptions,
): SyncLibraryMatch[] {
    const QUERY = prepareSyncText(normalizeSyncTitle(query));
    const MANUAL = options.manual ?? true;
    const AUTHOR_NAMES = preparedAuthorNames(options.author);
    const RANKED = index.books
        .map((entry) => ({
            book: entry.book,
            score: blendAuthorScore(
                libraryScore(QUERY, entry, MANUAL),
                preparedAuthorSimilarity(AUTHOR_NAMES, entry.authorNames),
            ),
        }))
        .filter(
            (match) => QUERY.text === "" || match.score >= MIN_SEARCH_SCORE,
        );
    RANKED.sort(
        (left, right) =>
            right.score - left.score ||
            left.book.title.localeCompare(right.book.title),
    );
    return RANKED;
}

/** Returns deterministic ranked results; an empty query browses the library alphabetically. */
export function rankSyncLibrary(
    query: string,
    books: readonly Book[],
    options: RankOptions = {},
): SyncLibraryMatch[] {
    return rankIndexedLibrary(query, syncLibraryIndex(books), options);
}

/** Keeps only plausible automatic suggestions and selects a clear best candidate. */
function fuzzyEntry(
    record: SyncRecord,
    index: SyncLibraryIndex,
): SyncReviewEntry {
    const RANKED = rankIndexedLibrary(record.title, index, {
        author: record.author,
        manual: false,
    })
        .filter((match) => match.score >= MIN_SUGGESTION_SCORE)
        .slice(0, MAX_SUGGESTIONS);
    let matchKind: SyncReviewEntry["matchKind"] = "none";
    if (RANKED.length > 0) {
        matchKind = "fuzzy";
    }
    return {
        conflictingRecords: [],
        matches: RANKED.map((match) => match.book),
        matchKind,
        record,
        requiresMatchReview: bestSuggestion(RANKED) === null,
        requiresSourceReview: false,
        suggestedBookId: RANKED[0]?.book.book_id ?? null,
    };
}

/** Chooses a best match only when its score clearly exceeds alternatives. */
function bestSuggestion(ranked: readonly SyncLibraryMatch[]): string | null {
    const FIRST = ranked[0];
    const NEXT_SCORE = ranked[1]?.score ?? 0;
    if (
        FIRST !== undefined &&
        FIRST.score >= CLEAR_MATCH_SCORE &&
        FIRST.score - NEXT_SCORE >= CLEAR_MATCH_MARGIN
    ) {
        return FIRST.book.book_id;
    }
    return null;
}

/** Library books whose normalized title equals the record's. */
function exactTitleMatches(index: SyncLibraryIndex, title: string): Book[] {
    if (title === "") {
        return [];
    }
    return [...(index.byTitle.get(title) ?? [])];
}

/** Prefers approved source links, then normalized exact titles, then ranked suggestions. */
export function matchIndexedSyncRecord(
    record: SyncRecord,
    index: SyncLibraryIndex,
): SyncReviewEntry {
    const LINKED = [...(index.bySource.get(syncSourceKey(record)) ?? [])];
    if (LINKED.length > 0) {
        return exactEntry(record, LINKED, "linked");
    }
    const EXACT = exactTitleMatches(index, normalizeSyncTitle(record.title));
    if (EXACT.length > 0) {
        return exactTitleEntry(record, EXACT);
    }
    return fuzzyEntry(record, index);
}

/** Matches one record; use `matchIndexedSyncRecord` with a shared index for many. */
export function matchSyncRecord(
    record: SyncRecord,
    books: readonly Book[],
): SyncReviewEntry {
    return matchIndexedSyncRecord(record, syncLibraryIndex(books));
}

/** Uses authors to choose among same-title books and to question a lone different author. */
function exactTitleEntry(
    record: SyncRecord,
    matches: readonly Book[],
): SyncReviewEntry {
    const RANKED = byAuthorAgreement(record, matches);
    return {
        ...exactEntry(record, RANKED, "exact"),
        requiresMatchReview: !isClearTitleChoice(record, RANKED),
    };
}

/** Selects only unique exact or previously linked matches. */
function exactEntry(
    record: SyncRecord,
    matches: Book[],
    matchKind: "exact" | "linked",
): SyncReviewEntry {
    return {
        conflictingRecords: [],
        matches,
        matchKind,
        record,
        requiresMatchReview: matches.length !== 1,
        requiresSourceReview: false,
        suggestedBookId: matches[0]?.book_id ?? null,
    };
}

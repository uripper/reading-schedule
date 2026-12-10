/** Normalizes library book fields and validated optional progress history. */
import type { Book, BookInput, BookStatus } from "../../types/types.ts";
import { normalizeCollections } from "./collection.ts";
import { resolveCoverSource } from "./cover-source.ts";
import {
    DEFAULT_DIFFICULTY,
    DEFAULT_PRIORITY,
    finishedAtForStatus,
    MAX_DIFFICULTY,
    MAX_PRIORITY,
    MIN_DIFFICULTY,
    MIN_PRIORITY,
    minBlocksPerSession,
    normalizeProgressAndPages,
    toBookId,
    toClampedInt,
    toTrimmedText,
    withNullableString,
} from "./model-normalize-helpers.ts";
import { progressHistory } from "./progress-history.ts";
import { normalizeScheduledDays } from "./scheduled_days.ts";
import { normalizeShelfName } from "./shelf.ts";
import { statusFromRaw } from "./status.ts";
import { clamp, toOptionalDate, toOptionalInt } from "./utils.ts";

const PROGRESS_MAX = 100;
const LEGACY_COVER_NOTE = "Custom cover uploaded.";

type NormalizedBookState = {
    wordsTotal: number | null;
    pagesTotal: number | null;
    normalized: ReturnType<typeof normalizeProgressAndPages>;
    status: BookStatus;
};

type NormalizedBookTotals = Pick<
    NormalizedBookState,
    "wordsTotal" | "pagesTotal"
>;

function normalizedTotals(book: BookInput): NormalizedBookTotals {
    return {
        pagesTotal: toOptionalInt(book.pages_total),
        wordsTotal: toOptionalInt(book.words_total),
    };
}

function normalizedProgressRaw(book: BookInput): number {
    const PROGRESS = Number(book.progress_percent ?? 0);
    if (!Number.isFinite(PROGRESS)) {
        return 0;
    }
    return clamp(PROGRESS, 0, PROGRESS_MAX);
}

function normalizedProgressState(
    book: BookInput,
    pagesTotal: number | null,
): ReturnType<typeof normalizeProgressAndPages> {
    return normalizeProgressAndPages(
        pagesTotal,
        toOptionalInt(book.pages_read),
        normalizedProgressRaw(book),
    );
}

function normalizedBookState(book: BookInput): NormalizedBookState {
    const TOTALS = normalizedTotals(book);
    const NORMALIZED = normalizedProgressState(book, TOTALS.pagesTotal);
    return {
        normalized: NORMALIZED,
        pagesTotal: TOTALS.pagesTotal,
        status: statusFromRaw(
            book.status,
            NORMALIZED.progress,
            NORMALIZED.pagesRead,
        ),
        wordsTotal: TOTALS.wordsTotal,
    };
}

/** Filters legacy upload messages while preserving book lookup provenance. */
function normalizedLookupNote(value: BookInput["lookup_note"]): string {
    const NOTE = toTrimmedText(value);
    if (
        NOTE === LEGACY_COVER_NOTE ||
        NOTE.startsWith(`${LEGACY_COVER_NOTE} `)
    ) {
        return "";
    }
    return NOTE;
}

function normalizedTextFields(
    book: BookInput,
    status: BookStatus,
): Partial<Book> {
    return {
        author: toTrimmedText(book.author),
        blocked_by: withNullableString(toTrimmedText(book.blocked_by)),
        book_id: toBookId(book.book_id),
        collections: normalizeCollections(book.collections),
        cover_local_path: toTrimmedText(book.cover_local_path),
        cover_url: toTrimmedText(book.cover_url),
        deadline: toOptionalDate(book.deadline),
        finished_at: finishedAtForStatus(status, book.finished_at),
        lookup_note: normalizedLookupNote(book.lookup_note),
        shelf: normalizeShelfName(book.shelf),
        status,
        title: toTrimmedText(book.title),
    };
}

function normalizedPreferenceFields(book: BookInput): Partial<Book> {
    return {
        difficulty: toClampedInt({
            fallback: DEFAULT_DIFFICULTY,
            maxValue: MAX_DIFFICULTY,
            minValue: MIN_DIFFICULTY,
            value: book.difficulty,
        }),
        priority: toClampedInt({
            fallback: DEFAULT_PRIORITY,
            maxValue: MAX_PRIORITY,
            minValue: MIN_PRIORITY,
            value: book.priority,
        }),
    };
}

function normalizedNumericMetrics(
    book: BookInput,
    state: NormalizedBookState,
): Partial<Book> {
    return {
        ...normalizedPreferenceFields(book),
        min_blocks_per_session: minBlocksPerSession(
            book.min_blocks_per_session,
        ),
        pages_read: state.normalized.pagesRead,
        pages_total: state.pagesTotal,
        progress_percent: state.normalized.progress,
        words_total: state.wordsTotal,
    };
}

/** Reads a daily limit, treating zero and negative values as no limit. */
function dailyLimitMinutes(book: BookInput): number | null {
    const MINUTES = toOptionalInt(book.max_minutes_per_day);
    if (MINUTES === null || MINUTES <= 0) {
        return null;
    }
    return MINUTES;
}

function normalizedScheduleFields(book: BookInput): Partial<Book> {
    return {
        max_minutes_per_day: dailyLimitMinutes(book),
        scheduled_days: normalizeScheduledDays(book.scheduled_days),
    };
}

/**
 * Normalizes raw/partial book input into canonical book model shape.
 * @param book - Partial book input from storage, form, or IPC payload.
 * @returns Normalized book with clamped numeric fields and consistent status data.
 */
export function normalizeBook(book: BookInput = {}): Book {
    const NORMALIZED_STATE = normalizedBookState(book);
    return {
        ...normalizedTextFields(book, NORMALIZED_STATE.status),
        ...normalizedNumericMetrics(book, NORMALIZED_STATE),
        ...normalizedScheduleFields(book),
        ...progressHistory(book),
    } as Book;
}

/**
 * Resolves preferred cover source path for rendering.
 * @param book - Book-like input containing cover fields.
 * @returns Local cover path when available, otherwise remote URL or empty string.
 */
export function bookCoverSrc(book: BookInput): string {
    const LOCAL_COVER_PATH = String(book.cover_local_path ?? "").trim();
    if (LOCAL_COVER_PATH !== "") {
        return resolveCoverSource(LOCAL_COVER_PATH);
    }

    const REMOTE_COVER_URL = String(book.cover_url ?? "").trim();
    return resolveCoverSource(REMOTE_COVER_URL);
}

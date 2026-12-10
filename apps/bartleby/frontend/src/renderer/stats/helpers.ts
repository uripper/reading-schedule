import type { Book, StatusBreakdown } from "../../types/types.ts";
import { finishDays } from "../books/finishes.ts";
import {
    BOOK_STATUS_DROPPED,
    BOOK_STATUS_IN_PROGRESS,
    BOOK_STATUS_READ,
    BOOK_STATUS_TO_READ,
} from "../books/status_catalog.ts";

const MONTHS_PER_YEAR = 12;
const DATE_YEAR_START_INDEX = 0;
const DATE_YEAR_END_INDEX = 4;
const DATE_MONTH_START_INDEX = 5;
const DATE_MONTH_END_INDEX = 7;
const MIN_MONTH_NUMBER = 1;
const MONTH_NUMBER_TO_INDEX_OFFSET = 1;

/**
 * Parses year component from a `YYYY-MM-DD` date key.
 * @param dateText - Date key text.
 * @returns Parsed year, or null when invalid.
 */
export function yearFromDateKey(dateText: string): number | null {
    const KEY = String(dateText || "").trim();
    if (KEY.length < DATE_YEAR_END_INDEX) {
        return null;
    }
    const PARSED = Number(
        KEY.slice(DATE_YEAR_START_INDEX, DATE_YEAR_END_INDEX),
    );
    if (!Number.isInteger(PARSED)) {
        return null;
    }
    return PARSED;
}

/**
 * Parses zero-based month index from a `YYYY-MM-DD` date key.
 * @param dateText - Date key text.
 * @returns Month index in `[0, 11]`, or null when invalid.
 */
export function monthIndexFromDateKey(dateText: string): number | null {
    const KEY = String(dateText || "").trim();
    const PARSED = Number(
        KEY.slice(DATE_MONTH_START_INDEX, DATE_MONTH_END_INDEX),
    );
    if (!Number.isInteger(PARSED)) {
        return null;
    }
    if (PARSED < MIN_MONTH_NUMBER || PARSED > MONTHS_PER_YEAR) {
        return null;
    }
    return PARSED - MONTH_NUMBER_TO_INDEX_OFFSET;
}

/**
 * Counts books by status for dashboard status distribution.
 * @param books - Book catalog.
 * @returns Status-to-count breakdown.
 */
export function statusBreakdown(books: Book[]): StatusBreakdown {
    const COUNTS: StatusBreakdown = {
        [BOOK_STATUS_TO_READ]: 0,
        [BOOK_STATUS_IN_PROGRESS]: 0,
        [BOOK_STATUS_READ]: 0,
        [BOOK_STATUS_DROPPED]: 0,
    };
    for (const BOOK of books) {
        COUNTS[BOOK.status] += 1;
    }
    return COUNTS;
}

/**
 * Collects every book finish in a year; a book read twice appears twice.
 * @param books - Book catalog.
 * @param year - Target year.
 * @returns Finish days in that year.
 */
export function finishDaysInYear(books: Book[], year: number): string[] {
    return books
        .flatMap(finishDays)
        .filter((day) => yearFromDateKey(day) === year);
}

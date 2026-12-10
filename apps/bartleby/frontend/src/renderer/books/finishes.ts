/** Days a book was finished, including the times before it was read again. */
import type { Book, BookInput } from "../../types/types.ts";
import { todayDayKey } from "../app/date_keys.ts";
import { isValidDayKey } from "../app/day_keys_compare.ts";
import { BOOK_STATUS_READ } from "./status_catalog.ts";

function isDay(value: unknown): value is string {
    return typeof value === "string" && isValidDayKey(value);
}

/** Days the book was finished before its current reading. */
export function pastFinishes(book: BookInput): string[] {
    const saved: unknown = book.past_finishes;
    return Array.isArray(saved) ? saved.filter(isDay) : [];
}

/** Every day the book was finished, each listed once. */
export function finishDays(book: Book): string[] {
    const days = new Set(pastFinishes(book));
    if (book.status === BOOK_STATUS_READ && isDay(book.finished_at)) {
        days.add(book.finished_at);
    }
    return [...days];
}

/**
 * Days to remember as past finishes once an edit is applied. A book marked
 * Read and changed back the same day was a correction, not a finish.
 * @param current - Book before the edit.
 * @param next - Book after the edit.
 * @returns Past finish days.
 */
export function pastFinishesAfterEdit(current: Book, next: Book): string[] {
    const wasCorrected = current.finished_at === todayDayKey();
    if (next.status === BOOK_STATUS_READ || wasCorrected) {
        return pastFinishes(current);
    }
    return finishDays(current);
}

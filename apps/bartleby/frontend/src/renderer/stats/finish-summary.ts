/**
 * Resolves planner finish estimates against the library's current books.
 */
import type { Book } from "../../types/types.ts";
import { schedulableBook } from "../books/status.ts";
import type { plannedFinishBookIds } from "./helpers-metrics.ts";

/**
 * Keeps planner finishes only for books the reader still intends to finish.
 * Past sessions stay in the schedule after a book is read, dropped, or deleted.
 */
export function plannedFinishesForUnreadBooks(
    books: readonly Book[],
    planned: ReturnType<typeof plannedFinishBookIds>,
): ReturnType<typeof plannedFinishBookIds> {
    const UNREAD_BOOK_IDS = new Set(
        books.filter(schedulableBook).map((book) => book.book_id),
    );
    const UNREAD_ENTRIES = [...planned.monthByBookId].filter(([bookId]) => {
        return UNREAD_BOOK_IDS.has(bookId);
    });
    return {
        ids: new Set(UNREAD_ENTRIES.map(([bookId]) => bookId)),
        monthByBookId: new Map(UNREAD_ENTRIES),
    };
}

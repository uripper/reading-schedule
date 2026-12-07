/** Keeps progress timestamps and sync source links through edits and serialization. */
import type { Book, BookInput } from "@reading-schedule/contracts";
import { localDayKeyFromIso } from "../app/date_keys.ts";
import { normalizedSyncLinks } from "../sync/links.ts";
import { pastFinishes, pastFinishesAfterEdit } from "./finishes.ts";
import { schedulableBook } from "./status.ts";

/** Retains validated optional history, migrating legacy Kobo records to source links. */
export function progressHistory(book: BookInput): Partial<Book> {
    const RESULT: Partial<Book> = {};
    const LINKS = normalizedSyncLinks(book);
    if (LINKS.length > 0) {
        RESULT.sync_links = LINKS;
    }
    const FINISHES = pastFinishes(book);
    if (FINISHES.length > 0) {
        RESULT.past_finishes = FINISHES;
    }
    if (typeof book.progress_updated_at === "string") {
        RESULT.progress_updated_at = book.progress_updated_at;
    }
    return RESULT;
}

/** Stamps real progress edits and preserves source history during metadata-only edits. */
export function withProgressHistory(current: Book, next: Book): Book {
    const HISTORY = progressHistory({
        ...current,
        past_finishes: pastFinishesAfterEdit(current, next),
    });
    if (
        current.progress_percent !== next.progress_percent ||
        current.pages_read !== next.pages_read
    ) {
        HISTORY.progress_updated_at = new Date().toISOString();
    }
    return { ...next, ...HISTORY };
}

/** Dates progress entered when a new book is created, without retroactively dating legacy books. */
export function withInitialProgressHistory(book: Book): Book {
    if (book.progress_percent > 0 || (book.pages_read ?? 0) > 0) {
        return { ...book, progress_updated_at: new Date().toISOString() };
    }
    return book;
}

/** Checks whether reading progress was last entered on the given day. */
export function progressedOn(book: BookInput, dayKey: string): boolean {
    return localDayKeyFromIso(book.progress_updated_at ?? "") === dayKey;
}

/** Checks whether a book being read still lacks the page reached on the given day. */
export function needsPageReached(book: Book, dayKey: string): boolean {
    return schedulableBook(book) && !progressedOn(book, dayKey);
}

/** IDs of the books whose reading progress was last entered on the given day. */
export function booksProgressedOn(
    books: Book[],
    dayKey: string,
): ReadonlySet<string> {
    return new Set(
        books
            .filter((book) => progressedOn(book, dayKey))
            .map((book) => book.book_id),
    );
}

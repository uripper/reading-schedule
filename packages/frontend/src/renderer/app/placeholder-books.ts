/** Removes starter books that have never become part of someone's reading. */
import type { Book, LoadedPlannerState } from "../../types/types.ts";
import { normalizeBook } from "../books/model-normalize.ts";

export interface PlaceholderBookResult {
    books: Book[];
    removed: number;
}

function isReferenced(saved: LoadedPlannerState, bookId: string): boolean {
    const HAS_DEPENDENT = saved.books?.some(
        (book) => book.book_id !== bookId && book.blocked_by === bookId,
    );
    const HAS_SESSION = saved.sessions?.some(
        (session) => session.book_id === bookId,
    );
    const HAS_COMPLETION = Object.keys(saved.schedule_completions ?? {}).some(
        (key) => key.includes(bookId),
    );
    const IS_BLOCKED = Object.keys(saved.blocked_day_books ?? {}).some((key) =>
        key.includes(bookId),
    );
    return Boolean(
        HAS_DEPENDENT || HAS_SESSION || HAS_COMPLETION || IS_BLOCKED,
    );
}

function isUntouchedSample(book: Book, sample: Book): boolean {
    if (
        JSON.stringify(normalizeBook(book)) !==
        JSON.stringify(normalizeBook(sample))
    ) {
        return false;
    }
    if (book.sync_links?.length) {
        return false;
    }
    return (
        book.remaining_words === undefined ||
        book.remaining_words === sample.remaining_words
    );
}

/** Keeps edited or referenced starter books while discarding untouched copies. */
export function withoutUntouchedSamples(
    saved: LoadedPlannerState,
    samples: readonly Book[],
): PlaceholderBookResult {
    const BOOKS = saved.books ?? [];
    const REMAINING = BOOKS.filter((book) => {
        const SAMPLE = samples.find(
            (candidate) => candidate.book_id === book.book_id,
        );
        if (SAMPLE === undefined) {
            return true;
        }
        return (
            !isUntouchedSample(book, SAMPLE) ||
            isReferenced(saved, book.book_id)
        );
    });
    return { books: REMAINING, removed: BOOKS.length - REMAINING.length };
}

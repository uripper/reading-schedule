/** Applies dialog edits immediately without waiting for cover processing. */
import type {
    Book,
    BookDialogSubmitPayload,
    BookSubmitPayload,
} from "../../types/types.ts";
import { assertNoNewBlockerCycle, unreadSeriesIds } from "./blocker-lineage.ts";
import {
    applyBulkBookSave,
    applyBulkBookUpdates,
    isBulkBookSubmitPayload,
} from "./bulk-edit-updates.ts";
import { bookWithoutTransientCover, upsertBookById } from "./save.ts";
import { applyScheduledDaysToShelfBooks } from "./save_scheduled_days.ts";

/** Builds a metadata-only single-book update and optional shelf-day propagation. */
function nextBooksAfterSingleSave(
    books: Book[],
    payload: BookSubmitPayload,
): Book[] {
    const SAVED_BOOK = bookWithoutTransientCover(payload.book);
    let nextBooks = upsertBookById(books, SAVED_BOOK);
    if (payload.applyScheduledDaysToShelf) {
        nextBooks = applyScheduledDaysToShelfBooks(nextBooks, SAVED_BOOK);
    }
    if (payload.applyPriorityToSeries === true) {
        nextBooks = applyBulkBookUpdates(
            nextBooks,
            unreadSeriesIds(nextBooks, SAVED_BOOK.book_id),
            { priority: SAVED_BOOK.priority },
        );
    }
    return nextBooks;
}

/** Keeps bulk edits scoped to the selected books without scheduling image work. */
function nextBooksAfterBulkSave(
    books: Book[],
    payload: Extract<BookDialogSubmitPayload, { type: "bulk_books" }>,
): Book[] {
    return applyBulkBookSave(books, payload);
}

/**
 * Computes the saved library snapshot without image work, rejecting After
 * Book links that would loop in the current library.
 * @param books - Latest library books.
 * @param payload - Dialog submit payload.
 * @returns Next library books.
 * @throws {Error} When the save would create an After Book cycle.
 */
export function nextBooksAfterDialogSave(
    books: Book[],
    payload: BookDialogSubmitPayload,
): Book[] {
    let nextBooks: Book[];
    if (isBulkBookSubmitPayload(payload)) {
        nextBooks = nextBooksAfterBulkSave(books, payload);
    } else {
        nextBooks = nextBooksAfterSingleSave(books, payload);
    }
    assertNoNewBlockerCycle(books, nextBooks);
    return nextBooks;
}

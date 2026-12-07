/**
 * Clears planned sessions of books the reader is done with.
 *
 * Reading history stays: past days and completed sessions are never cleared.
 * A book finished today keeps today's session, so it can still be completed.
 */

import type {
    Book,
    PlannerScheduleRow,
    ScheduleCompletions,
} from "../../types/types.ts";
import { schedulableBook } from "../books/status.ts";
import { BOOK_STATUS_READ } from "../books/status_catalog.ts";
import { isScheduleRowCompleted } from "../calendar/utils.ts";
import { todayDayKey } from "./date_keys.ts";
import { isOnOrAfterDay } from "./day_keys_compare.ts";

interface OpenScheduleArgs {
    completions: ScheduleCompletions;
    /** The whole library; a book missing from it was deleted. */
    libraryBooks: Book[];
    rows: PlannerScheduleRow[];
    todayKey?: string;
}

function finishedOnRowDay(book: Book, row: PlannerScheduleRow): boolean {
    return book.status === BOOK_STATUS_READ && book.finished_at === row.date;
}

function staysPlanned(
    row: PlannerScheduleRow,
    book: Book | undefined,
): boolean {
    if (book === undefined) {
        return false;
    }
    return (
        schedulableBook(book) ||
        row.placed_after_closing === true ||
        finishedOnRowDay(book, row)
    );
}

/**
 * Keeps history and the planned sessions of books still being read.
 * @param args - Schedule rows, the library, and completion flags.
 * @returns Rows without sessions left over from finished, dropped, or deleted books.
 */
export function rowsForOpenBooks(args: OpenScheduleArgs): PlannerScheduleRow[] {
    const todayKey = args.todayKey ?? todayDayKey();
    const booksById = new Map(
        args.libraryBooks.map((book) => [book.book_id, book]),
    );
    return args.rows.filter(
        (row) =>
            !isOnOrAfterDay(row.date, todayKey) ||
            isScheduleRowCompleted(row, args.completions) ||
            staysPlanned(row, booksById.get(String(row.book_id))),
    );
}

/** Compares deadlines with planned finish dates and words the result for readers. */
import type { Book, PlannerScheduleRow } from "../../types/types.ts";
import { todayDayKey } from "../app/date_keys.ts";
import { finishDatesByBookId } from "./finish-dates.ts";
import { schedulableBook } from "./status.ts";

const MS_PER_DAY = 86_400_000;
const NAMED_BOOKS = 3;

const DAY_FORMAT = new Intl.DateTimeFormat(undefined, {
    day: "numeric",
    month: "short",
});
const DAY_AND_YEAR_FORMAT = new Intl.DateTimeFormat(undefined, {
    day: "numeric",
    month: "short",
    year: "numeric",
});

function dateFromDayKey(dayKey: string): Date {
    return new Date(`${dayKey}T00:00:00`);
}

/** Short date; the year appears only when it is not the current one. */
function shortDate(dayKey: string): string {
    const date = dateFromDayKey(dayKey);
    if (Number.isNaN(date.getTime())) {
        return dayKey;
    }
    const isThisYear = date.getFullYear() === new Date().getFullYear();
    return (isThisYear ? DAY_FORMAT : DAY_AND_YEAR_FORMAT).format(date);
}

/** Days an unfinished book is planned to finish after its deadline. */
function daysLate(book: Book, finishDate: string | undefined): number {
    // A past session finished nothing: the book still has words to read.
    if (
        finishDate === undefined ||
        finishDate < todayDayKey() ||
        !schedulableBook(book)
    ) {
        return 0;
    }
    const late =
        dateFromDayKey(finishDate).getTime() -
        dateFromDayKey(book.deadline ?? "").getTime();
    // Rounding absorbs the hour gained or lost when clocks change.
    return Math.max(0, Math.round(late / MS_PER_DAY) || 0);
}

/**
 * Describes a book's deadline, and how late the plan finishes it if it does.
 * @param book - Book to describe.
 * @param finishDate - Day of the book's last planned session.
 * @returns Due date and any lateness, or `null` without a deadline.
 */
export function dueText(
    book: Book,
    finishDate: string | undefined,
): string | null {
    if (book.deadline === null || book.deadline === "") {
        return null;
    }
    const due = shortDate(book.deadline);
    const days = daysLate(book, finishDate);
    if (days === 0) {
        return due;
    }
    const unit = days === 1 ? "day" : "days";
    return `${due} · finishes ${shortDate(finishDate ?? "")} (${days} ${unit} late)`;
}

function titleList(books: Book[]): string {
    const titles = books.slice(0, NAMED_BOOKS).map((book) => book.title);
    const unnamed = books.length - titles.length;
    if (unnamed > 0) {
        titles.push(`and ${unnamed} more`);
    }
    return titles.join(", ");
}

/**
 * Names the books the plan finishes after their deadlines.
 * @param books - Library books.
 * @param rows - Planned sessions.
 * @returns Status message, or an empty string when every book is on time.
 */
export function missedDeadlinesMessage(
    books: Book[],
    rows: PlannerScheduleRow[],
): string {
    const finishDates = finishDatesByBookId(rows);
    const late = books.filter(
        (book) => daysLate(book, finishDates[book.book_id]) > 0,
    );
    if (late.length === 0) {
        return "";
    }
    const subject =
        late.length === 1
            ? "1 book will miss its deadline"
            : `${late.length} books will miss their deadlines`;
    return `${subject}: ${titleList(late)}`;
}

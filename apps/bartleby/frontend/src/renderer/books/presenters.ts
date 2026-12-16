/** Formats book card text: progress, word counts, metadata, and subtitles. */
import type { BlockerMeta, Book, BookMetaOptions } from "../../types/types.ts";
import { WORDS_PER_PAGE } from "./constants.ts";
import { dueText } from "./deadline-status.ts";
import { shelfLabelForBook } from "./shelf.ts";
import { formatInt } from "./utils.ts";

/** Separator between a main title and its subtitle: a colon or a spaced dash. */
const SUBTITLE_SEPARATOR = /:|\s[-–—]\s/u;
const PERCENT_FORMAT = new Intl.NumberFormat(undefined, {
    maximumFractionDigits: 2,
    minimumFractionDigits: 1,
});

/**
 * Checks whether an optional numeric value is a positive finite number.
 * @param value - Numeric value that may be nullish.
 * @returns `true` when value exists and is greater than zero.
 */
function hasPositiveNumber(value: number | null | undefined): boolean {
    if (value === null || value === undefined) {
        return false;
    }
    return value > 0;
}

/**
 * Shortens a title for the card's "After:" line by dropping a subtitle after
 * a colon or dash. The card truncates whatever is left with an ellipsis.
 * @param title - Full book title.
 * @returns Main title.
 */
export function shortBookTitle(title: string): string {
    const MAIN = title.split(SUBTITLE_SEPARATOR)[0]?.trim() ?? "";
    if (MAIN === "") {
        return title.trim();
    }
    return MAIN;
}

/**
 * Builds blocker metadata text with title resolution when available.
 * @param book - Book to describe.
 * @param titleById - Book-title lookup keyed by `book_id`.
 * @returns Blocker metadata or `null` when no blocker is set.
 */
export function blockerMeta(
    book: Book,
    titleById: Record<string, string>,
): BlockerMeta | null {
    const BLOCKER_BOOK_ID = String(book.blocked_by ?? "").trim();
    if (BLOCKER_BOOK_ID === "") {
        return null;
    }
    const RESOLVED_BLOCKER = titleById[BLOCKER_BOOK_ID];
    let blockerLabel = BLOCKER_BOOK_ID;
    if (typeof RESOLVED_BLOCKER === "string" && RESOLVED_BLOCKER !== "") {
        blockerLabel = RESOLVED_BLOCKER;
    }
    return {
        blockerBookId: BLOCKER_BOOK_ID,
        fullTitle: blockerLabel,
        label: `After: ${shortBookTitle(blockerLabel)}`,
    };
}

/**
 * Words a book's progress.
 * @param book - Book to present.
 * @returns Percent read.
 */
export function percentLabel(book: Book): string {
    return `${PERCENT_FORMAT.format(Number(book.progress_percent))}%`;
}

/**
 * Words the pages behind a book's progress.
 * @param book - Book to present.
 * @returns Pages read, out of the total when it is known.
 */
export function pagesLabel(book: Book): string {
    const PAGES_READ = Math.max(0, Number(book.pages_read ?? 0));
    if (hasPositiveNumber(book.pages_total)) {
        return `${formatInt(PAGES_READ)}/${formatInt(Number(book.pages_total))} pages`;
    }
    return `${formatInt(PAGES_READ)} pages read`;
}

/**
 * Builds word-count summary text for each book card.
 * @param book - Book to present.
 * @returns Word total label or page-based estimate fallback.
 */
export function wordsLabel(book: Book): string {
    const WORDS_TOTAL = book.words_total;
    if (hasPositiveNumber(WORDS_TOTAL)) {
        return `${formatInt(WORDS_TOTAL)} words`;
    }
    const PAGES_TOTAL = book.pages_total;
    if (hasPositiveNumber(PAGES_TOTAL)) {
        return `${formatInt(Number(PAGES_TOTAL) * WORDS_PER_PAGE)} word estimate`;
    }
    return "No word estimate";
}

/** One labelled fact on a book card. */
interface BookFact {
    readonly label: string;
    readonly value: string;
}

/**
 * Lists a book's due date and shelf. Collections are left to the Library's
 * collection filter.
 * @param book - Book to present.
 * @param options - Planned finish, and whether the shelf is shown.
 * @returns Facts in reading order.
 */
export function bookFacts(
    book: Book,
    options: BookMetaOptions = {},
): BookFact[] {
    const FACTS: BookFact[] = [];
    const DUE = dueText(book, options.finishDate);
    if (DUE !== null) {
        FACTS.push({ label: "Deadline", value: DUE });
    }
    if (options.showShelfMeta === true) {
        FACTS.push({ label: "Shelf", value: shelfLabelForBook(book) });
    }
    return FACTS;
}

/**
 * Builds secondary subtitle text for a book card.
 * @param book - Book to present.
 * @returns Author text, lookup note, or fallback label.
 */
export function subtitle(book: Book): string {
    if (book.author !== "") {
        return book.author;
    }
    if (book.lookup_note !== "") {
        return book.lookup_note;
    }
    return "No author metadata";
}

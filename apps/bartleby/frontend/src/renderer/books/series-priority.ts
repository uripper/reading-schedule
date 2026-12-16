/**
 * The book dialog's "Apply to all in series" button. Pressing it marks the
 * series to get the book's priority when the dialog is saved.
 */
import type { Book, BookFormRefs } from "../../types/types.ts";
import { unreadSeriesIds } from "./blocker-lineage.ts";

const PRESSED_ATTR = "aria-pressed";
const SMALLEST_SERIES = 2;

type SeriesPriorityRefs = Pick<
    BookFormRefs,
    "seriesPriorityBtn" | "seriesPriorityField"
>;

/** Checks whether saving should give the whole series the book's priority. */
export function seriesPriorityChosen(
    refs: Pick<BookFormRefs, "seriesPriorityBtn">,
): boolean {
    return refs.seriesPriorityBtn.getAttribute(PRESSED_ATTR) === "true";
}

/**
 * Releases the button and shows it only for a book in a series.
 * @param refs - Book form references.
 * @param book - Saved book being edited; null for a new book or a mass edit.
 * @param books - Library books.
 */
export function syncSeriesPriority(
    refs: SeriesPriorityRefs,
    book: Book | null,
    books: Book[],
): void {
    const { seriesPriorityBtn: button, seriesPriorityField: field } = refs;
    const count =
        book === null ? 0 : unreadSeriesIds(books, book.book_id).length;
    button.setAttribute(PRESSED_ATTR, "false");
    button.textContent = `Apply to all ${count} in series`;
    field.hidden = count < SMALLEST_SERIES;
}

/** Lets the button be pressed and released. */
export function bindSeriesPriority(refs: SeriesPriorityRefs): void {
    const { seriesPriorityBtn: button } = refs;
    button.onclick = (): void => {
        button.setAttribute(PRESSED_ATTR, String(!seriesPriorityChosen(refs)));
    };
}

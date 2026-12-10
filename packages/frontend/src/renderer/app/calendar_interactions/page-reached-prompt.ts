/** Asks in a popup how far the reader got in the session they just completed. */
import type { Book, PageReached } from "../../../types/types.ts";
import { confirmAction } from "../../confirm/action-confirm.ts";
import { normalizedPercentValue } from "../today/today-progress-percent.ts";
import { normalizedPagesValue } from "../today/today_carousel_progress.ts";

interface PageReachedField {
    accepts(this: void): boolean;
    input: HTMLInputElement;
    nodes: HTMLElement[];
}

/** Explains why the entered value cannot be saved, or returns no text. */
function valueProblem(book: Book, text: string): string {
    if (text.trim() === "") {
        return "Enter how far you got, or choose Skip.";
    }
    if (book.pages_total === null) {
        return normalizedPercentValue({ currentPercent: 0, percentText: text })
            .error;
    }
    return normalizedPagesValue({
        currentPagesRead: null,
        pagesText: text,
        pagesTotal: book.pages_total,
    }).error;
}

function fieldLabel(book: Book): string {
    if (book.pages_total === null) {
        return "% reached";
    }
    return `Page reached (of ${book.pages_total})`;
}

function pageReachedInput(): HTMLInputElement {
    const INPUT = document.createElement("input");
    INPUT.className = "field-number";
    INPUT.type = "text";
    INPUT.inputMode = "decimal";
    INPUT.autocomplete = "off";
    return INPUT;
}

function labelFor(book: Book, input: HTMLInputElement): HTMLElement {
    const LABEL = document.createElement("label");
    LABEL.append(fieldLabel(book), input);
    return LABEL;
}

function problemNode(): HTMLElement {
    const PROBLEM = document.createElement("p");
    PROBLEM.className = "dialog-warning action-confirm-warning";
    PROBLEM.hidden = true;
    PROBLEM.setAttribute("role", "alert");
    return PROBLEM;
}

function pageReachedField(book: Book): PageReachedField {
    const INPUT = pageReachedInput();
    const PROBLEM = problemNode();
    return {
        accepts: (): boolean => {
            const TEXT = valueProblem(book, INPUT.value);
            PROBLEM.hidden = TEXT === "";
            PROBLEM.textContent = TEXT;
            return TEXT === "";
        },
        input: INPUT,
        nodes: [labelFor(book, INPUT), PROBLEM],
    };
}

/** Reads a value `valueProblem` found nothing wrong with. */
function enteredProgress(book: Book, text: string): PageReached {
    if (book.pages_total === null) {
        return {
            progressPercent: normalizedPercentValue({
                currentPercent: 0,
                percentText: text,
            }).value,
        };
    }
    return { pagesRead: Math.round(Number(text)) };
}

function title(book: Book): string {
    if (book.pages_total === null) {
        return "How far did you get?";
    }
    return "What page did you reach?";
}

/**
 * Opens the popup for a book; it never guesses a page.
 * @param book - Book whose session was just completed.
 * @returns Progress entered, or null when the reader skips.
 */
export async function askPageReached(book: Book): Promise<PageReached | null> {
    const FIELD = pageReachedField(book);
    const SAVED = await confirmAction({
        cancelLabel: "Skip",
        confirmLabel: "Save",
        field: FIELD,
        message: book.title,
        title: title(book),
    });
    if (!SAVED) {
        return null;
    }
    return enteredProgress(book, FIELD.input.value);
}

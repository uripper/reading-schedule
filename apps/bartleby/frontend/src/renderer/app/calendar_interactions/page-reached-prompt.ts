/** Asks in a popup how far the reader got in the session they just completed. */
import type { Book, PageReached } from "../../../types/types.ts";
import { confirmAction } from "../../confirm/action-confirm.ts";
import { normalizedPercentValue } from "../today/today-progress-percent.ts";
import { normalizedPagesValue } from "../today/today_carousel_progress.ts";

const UNIT_LABELS = { pages: "Page reached", percent: "% reached" };

type ProgressUnit = "pages" | "percent";

interface PageReachedField {
    accepts(this: void): boolean;
    entered(this: void): PageReached;
    input: HTMLInputElement;
    nodes: HTMLElement[];
}

interface UnitChoice {
    node: HTMLElement;
    unit(this: void): ProgressUnit;
}

function pagesValue(book: Book, text: string) {
    return normalizedPagesValue({
        currentPagesRead: null,
        pagesText: text,
        pagesTotal: book.pages_total,
    });
}

function percentValue(text: string) {
    return normalizedPercentValue({ currentPercent: 0, percentText: text });
}

/** Explains why the entered value cannot be saved, or returns no text. */
function valueProblem(book: Book, unit: ProgressUnit, text: string): string {
    if (text.trim() === "") {
        return "Enter how far you got, or choose Skip.";
    }
    if (unit === "percent") {
        return percentValue(text).error;
    }
    return pagesValue(book, text).error;
}

/** Reads a value `valueProblem` found nothing wrong with. */
function enteredProgress(
    book: Book,
    unit: ProgressUnit,
    text: string,
): PageReached {
    if (unit === "percent") {
        return { progressPercent: percentValue(text).value };
    }
    return { pagesRead: pagesValue(book, text).value };
}

function pageReachedInput(): HTMLInputElement {
    const INPUT = document.createElement("input");
    INPUT.className = "field-number";
    INPUT.type = "text";
    INPUT.inputMode = "decimal";
    INPUT.autocomplete = "off";
    return INPUT;
}

function problemNode(): HTMLElement {
    const PROBLEM = document.createElement("p");
    PROBLEM.className = "dialog-warning action-confirm-warning";
    PROBLEM.hidden = true;
    PROBLEM.setAttribute("role", "alert");
    return PROBLEM;
}

function unitOption(unit: ProgressUnit, text: string): HTMLOptionElement {
    const OPTION = document.createElement("option");
    OPTION.value = unit;
    OPTION.textContent = text;
    return OPTION;
}

/** Offers the page or the percentage, starting on the page. */
function unitSelector(
    pagesTotal: number,
    onChange: (unit: ProgressUnit) => void,
): UnitChoice {
    const SELECTOR = document.createElement("select");
    SELECTOR.className = "select-plain";
    SELECTOR.setAttribute("aria-label", "Progress unit");
    SELECTOR.append(
        unitOption("pages", `${UNIT_LABELS.pages} (of ${pagesTotal})`),
        unitOption("percent", UNIT_LABELS.percent),
    );
    SELECTOR.value = "pages";
    const UNIT = (): ProgressUnit => {
        if (SELECTOR.value === "percent") {
            return "percent";
        }
        return "pages";
    };
    SELECTOR.addEventListener("change", () => {
        onChange(UNIT());
    });
    return { node: SELECTOR, unit: UNIT };
}

/** Names the only unit a book without a page count can use. */
function percentOnly(): UnitChoice {
    const LABEL = document.createElement("span");
    LABEL.textContent = UNIT_LABELS.percent;
    return { node: LABEL, unit: () => "percent" };
}

function unitChoice(
    book: Book,
    onChange: (unit: ProgressUnit) => void,
): UnitChoice {
    if (book.pages_total === null) {
        return percentOnly();
    }
    return unitSelector(book.pages_total, onChange);
}

function pageReachedField(book: Book): PageReachedField {
    const INPUT = pageReachedInput();
    const PROBLEM = problemNode();
    const CHOICE = unitChoice(book, (unit) => {
        INPUT.setAttribute("aria-label", UNIT_LABELS[unit]);
        PROBLEM.hidden = true;
    });
    INPUT.setAttribute("aria-label", UNIT_LABELS[CHOICE.unit()]);
    return {
        accepts: (): boolean => {
            const TEXT = valueProblem(book, CHOICE.unit(), INPUT.value);
            PROBLEM.hidden = TEXT === "";
            PROBLEM.textContent = TEXT;
            return TEXT === "";
        },
        entered: () => enteredProgress(book, CHOICE.unit(), INPUT.value),
        input: INPUT,
        nodes: [CHOICE.node, INPUT, PROBLEM],
    };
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
        title: "How far did you get?",
    });
    if (!SAVED) {
        return null;
    }
    return FIELD.entered();
}

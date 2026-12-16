/** Builds card buttons that navigate to schedule days or other book cards. */
import type { BlockerMeta, CardNavigationActions } from "../../types/types.ts";
import { navigateToEstimatedFinishDate } from "./estimated_finish_navigation.ts";

const ESTIMATED_FINISH_BUTTON_CLASS = "book-estimated-finish-btn";
const FINISHED_BUTTON_CLASS = "book-finished-btn";
const AFTER_LINK_BUTTON_CLASS = "book-after-link-btn";
const ESTIMATED_FINISH_LABEL = "Est. finish";
const FINISHED_LABEL = "Finished";
const OPEN_IN_SCHEDULE_TITLE = "Open in schedule";
const DATE_KEY_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/u;
const FULL_DATE_FORMAT = new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
});
type FinishDateButtonSpec = {
    className: string;
    dateKey: string;
    label: string;
    title: string;
};

/**
 * Formats a finish date with a short month so it fits the card, e.g.
 * `Dec 3, 2026`.
 * @param dateKey - Day key in `YYYY-MM-DD` form.
 * @returns Full date text, or the key itself when it cannot be read.
 */
export function formatFinishDate(dateKey: string): string {
    const PARTS = DATE_KEY_PATTERN.exec(dateKey);
    if (PARTS === null) {
        return dateKey;
    }
    const DATE = new Date(
        Number(PARTS[1]),
        Number(PARTS[2]) - 1,
        Number(PARTS[3]),
    );
    return FULL_DATE_FORMAT.format(DATE);
}

/**
 * Creates one part of the finish date.
 * @param className - Line class.
 * @param text - Line text.
 * @returns Line element.
 */
function finishLine(className: string, text: string): HTMLSpanElement {
    const LINE = document.createElement("span");
    LINE.className = className;
    LINE.textContent = text;
    return LINE;
}

/**
 * Builds a finish-date control that opens the schedule on its day.
 * @param spec - Class, label, and book title for the control.
 * @param actions - Shared card navigation callbacks.
 * @returns Configured button element.
 */
function finishDateButton(
    spec: FinishDateButtonSpec,
    actions: CardNavigationActions,
): HTMLButtonElement {
    const BUTTON = document.createElement("button");
    BUTTON.type = "button";
    const SHOWN_DATE = formatFinishDate(spec.dateKey);
    BUTTON.className = `pair book-finish-btn ${spec.className}`;
    BUTTON.dataset.finishDate = spec.dateKey;
    BUTTON.setAttribute(
        "aria-label",
        `${spec.label} ${SHOWN_DATE}. Open ${spec.title} in schedule`,
    );
    BUTTON.title = OPEN_IN_SCHEDULE_TITLE;
    BUTTON.append(
        finishLine("book-finish-label", spec.label),
        finishLine("book-finish-date", SHOWN_DATE),
    );
    BUTTON.onclick = () => {
        navigateToEstimatedFinishDate(spec.dateKey, (nextDateKey) => {
            actions.onEstimatedFinishNavigate(nextDateKey);
        });
    };
    return BUTTON;
}

/**
 * Builds interactive estimated-finish control for schedulable books.
 * @param dateKey - Estimated finish date key.
 * @param title - Title of the book that finishes.
 * @param actions - Shared card navigation callbacks.
 * @returns Configured button element.
 */
export function estimatedFinishButton(
    dateKey: string,
    title: string,
    actions: CardNavigationActions,
): HTMLButtonElement {
    return finishDateButton(
        {
            className: ESTIMATED_FINISH_BUTTON_CLASS,
            dateKey,
            label: ESTIMATED_FINISH_LABEL,
            title,
        },
        actions,
    );
}

/**
 * Builds interactive finished-date control for read books.
 * @param dateKey - Day key the book was finished on.
 * @param title - Title of the book that finishes.
 * @param actions - Shared card navigation callbacks.
 * @returns Configured button element.
 */
export function finishedDateButton(
    dateKey: string,
    title: string,
    actions: CardNavigationActions,
): HTMLButtonElement {
    return finishDateButton(
        {
            className: FINISHED_BUTTON_CLASS,
            dateKey,
            label: FINISHED_LABEL,
            title,
        },
        actions,
    );
}

/**
 * Builds the card's short "After:" link, which scrolls to the book this one
 * comes after. Long titles are cut with an ellipsis; the tooltip has it all.
 * @param blocker - Short label, full title, and id of the earlier book.
 * @param onNavigate - Callback used to navigate to a book id.
 * @returns Configured button element.
 */
export function afterBookLinkButton(
    blocker: BlockerMeta,
    onNavigate: (bookId: string) => void,
): HTMLButtonElement {
    const BUTTON = document.createElement("button");
    BUTTON.type = "button";
    BUTTON.className = `book-link-btn ${AFTER_LINK_BUTTON_CLASS}`;
    BUTTON.dataset.afterBookId = blocker.blockerBookId;
    BUTTON.textContent = blocker.label;
    BUTTON.title = `After: ${blocker.fullTitle}`;
    BUTTON.setAttribute(
        "aria-label",
        `Go to ${blocker.fullTitle}, read before this book`,
    );
    BUTTON.onclick = () => {
        onNavigate(blocker.blockerBookId);
    };
    return BUTTON;
}

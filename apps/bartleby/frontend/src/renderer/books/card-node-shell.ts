/** Builds the shell nodes of a book card: root, cover, heading, and actions. */
import type { Book, CardRenderContext } from "../../types/types.ts";
import { bookArtworkIdentity } from "./book-artwork-identity.ts";
import {
    estimatedFinishButton,
    finishedDateButton,
} from "./card-navigation-buttons.ts";
import { createCover } from "./cover-node.ts";
import { bindFinishedCoverContours } from "./finished-cover-contours.ts";
import { bookCoverSrc } from "./model-normalize.ts";
import { subtitle } from "./presenters.ts";
import {
    BOOK_STATUS_DROPPED,
    BOOK_STATUS_IN_PROGRESS,
    BOOK_STATUS_READ,
    BOOK_STATUS_TO_READ,
    statusLabel,
} from "./status_catalog.ts";

const CARD_CLASS = "book-card item";
const READ_CARD_CLASS = "is-read-card";
const NO_COVER_LABEL = "Click to add cover";

/**
 * Builds class-name text for a card based on book status.
 * @param status - Book status value.
 * @returns Class-name text for card root element.
 */
export function cardClassNameForStatus(status: Book["status"]): string {
    if (status === BOOK_STATUS_READ) {
        return `${CARD_CLASS} ${READ_CARD_CLASS}`;
    }
    return CARD_CLASS;
}

/**
 * Builds the finish-date node shown under the card stats.
 * @param book - Book model to inspect.
 * @param context - Shared render context for finish dates and navigation.
 * @returns Finished-date control for read books, estimated-finish control
 * for schedulable books, or `null` when no finish date applies.
 */
function finishDateNode(
    book: Book,
    context: CardRenderContext,
): HTMLElement | null {
    const FINISH_DATE = context.finishDateByBookId[book.book_id];
    if (!FINISH_DATE) {
        return null;
    }
    if (book.status === BOOK_STATUS_READ) {
        return finishedDateButton(FINISH_DATE, book.title, context);
    }
    if (
        book.status === BOOK_STATUS_IN_PROGRESS ||
        book.status === BOOK_STATUS_TO_READ
    ) {
        return estimatedFinishButton(FINISH_DATE, book.title, context);
    }
    return null;
}

/**
 * Builds the cover button for one book: its image, or its landscape and title.
 * @param book - Book object used to build the cover button.
 * @param title - Title shown or described by the cover.
 * @returns Button that opens the book.
 */
export function coverButtonForBook(
    book: Book,
    title: string,
): HTMLButtonElement {
    const COVER_BUTTON = document.createElement("button");
    COVER_BUTTON.className = "book-cover-btn edit-book-btn";
    COVER_BUTTON.dataset.bookId = String(book.book_id || "");
    COVER_BUTTON.type = "button";
    const SRC = bookCoverSrc(book);
    const COVER = createCover({
        artwork: bookArtworkIdentity(book),
        loading: "lazy",
        src: SRC,
        title,
    });
    COVER.classList.add("cover-standing");
    if (!SRC) {
        COVER_BUTTON.setAttribute("aria-label", `${title}. ${NO_COVER_LABEL}`);
    }
    COVER_BUTTON.append(COVER);
    if (book.status === BOOK_STATUS_READ) {
        bindFinishedCoverContours(COVER_BUTTON);
    }
    return COVER_BUTTON;
}

/**
 * Creates the title heading for a book card.
 * @param title - Book title text.
 * @returns Configured title heading element.
 */
export function cardHeadingNode(title: string): HTMLHeadingElement {
    const HEADING = document.createElement("h3");
    HEADING.className = "book-name book-title";
    HEADING.textContent = title;
    HEADING.title = title;
    return HEADING;
}

const STATUS_ICONS: Record<Book["status"], string> = {
    [BOOK_STATUS_DROPPED]: "icon-x",
    [BOOK_STATUS_IN_PROGRESS]: "icon-book-open",
    [BOOK_STATUS_READ]: "icon-check",
    [BOOK_STATUS_TO_READ]: "icon-bookmark",
};

/**
 * Creates the status of a book card: its icon and its word.
 * @param status - Book status value.
 * @returns Configured status element.
 */
export function cardStatusNode(status: Book["status"]): HTMLParagraphElement {
    const STATUS = document.createElement("p");
    STATUS.className = "book-status";
    const ICON = document.createElement("span");
    ICON.className = `icon ${STATUS_ICONS[status]}`;
    ICON.setAttribute("aria-hidden", "true");
    const WORD = document.createElement("span");
    WORD.textContent = statusLabel(status);
    STATUS.append(ICON, WORD);
    return STATUS;
}

/**
 * Creates the subtitle element for a book card.
 * @param book - Book model used to build subtitle text.
 * @returns Configured subtitle element.
 */
export function cardSubtitleNode(book: Book): HTMLParagraphElement {
    const SUBTITLE = document.createElement("p");
    SUBTITLE.className = "book-subtitle";
    SUBTITLE.textContent = subtitle(book);
    return SUBTITLE;
}

/**
 * Creates the edit button for a book card.
 * @param bookId - Book identifier used by card actions.
 * @param title - Book title, which tells one Edit from another.
 * @returns Configured edit button element.
 */
function editBookButton(bookId: string, title: string): HTMLButtonElement {
    const EDIT_BTN = document.createElement("button");
    EDIT_BTN.className = "btn btn-icon btn-target edit-book-btn";
    EDIT_BTN.type = "button";
    EDIT_BTN.dataset.bookId = bookId;
    EDIT_BTN.setAttribute("aria-label", `Edit ${title}`);
    const ICON = document.createElement("span");
    ICON.className = "icon icon-pencil";
    ICON.setAttribute("aria-hidden", "true");
    EDIT_BTN.append(ICON);
    return EDIT_BTN;
}

/**
 * Creates the corner of a book card, which holds its Edit command.
 * @param bookId - Book identifier used by the command.
 * @param title - Book title, which names the command.
 * @returns Configured corner.
 */
export function cardActionsNode(bookId: string, title: string): HTMLDivElement {
    const ACTIONS = document.createElement("div");
    ACTIONS.className = "book-actions";
    ACTIONS.append(editBookButton(bookId, title));
    return ACTIONS;
}

/**
 * Creates the finish-date line of a book card.
 * @param book - Book model whose finish date is shown.
 * @param context - Shared render context for finish-date navigation.
 * @returns Configured line, empty when no finish date applies.
 */
export function cardFinishNode(
    book: Book,
    context: CardRenderContext,
): HTMLDivElement {
    const FINISH = document.createElement("div");
    FINISH.className = "book-finish";
    const BUTTON = finishDateNode(book, context);
    if (BUTTON !== null) {
        FINISH.append(BUTTON);
    }
    return FINISH;
}

/**
 * Creates the root card element for one book.
 * @param book - Book model to render.
 * @param bookId - Book identifier used in datasets.
 * @returns Configured card root element.
 */
export function cardRootNode(book: Book, bookId: string): HTMLElement {
    const CARD = document.createElement("article");
    CARD.className = cardClassNameForStatus(book.status);
    CARD.dataset.bookId = bookId;
    CARD.dataset.status = String(book.status);
    return CARD;
}

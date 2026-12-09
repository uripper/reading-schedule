/** Builds full book card DOM nodes: cover, metadata, stats, and actions. */
import type { Book, CardRenderContext } from "../../types/types.ts";
import { afterBookLinkButton } from "./card-navigation-buttons.ts";
import {
    cardActionsNode,
    cardFinishNode,
    cardHeadingNode,
    cardRootNode,
    cardStatusNode,
    cardSubtitleNode,
    coverButtonForBook,
} from "./card-node-shell.ts";
import { scrollToBookCard } from "./card_scroll_target.ts";
import {
    blockerMeta,
    bookFacts,
    pagesLabel,
    percentLabel,
    wordsLabel,
} from "./presenters.ts";
import { BOOK_STATUS_TO_READ } from "./status_catalog.ts";

const PROGRESS_MAX_PERCENT = 100;
const MASS_EDITABLE_CLASS = "is-mass-editable";
const MASS_SELECTED_CLASS = "is-mass-selected";
type CardMetaNodeArgs = {
    book: Book;
    title: string;
    bookId: string;
    context: CardRenderContext;
};

/**
 * Progress shows from In Progress onward; a To Read book has none to show.
 * @param book - Book model.
 * @returns `true` when the progress bar and page count belong on the card.
 */
function showsProgress(book: Book): boolean {
    return book.status !== BOOK_STATUS_TO_READ;
}

/**
 * Creates the card's progress bar.
 * @param book - Book model.
 * @returns Progress element.
 */
function cardProgressNode(book: Book): HTMLProgressElement {
    const BAR = document.createElement("progress");
    BAR.className = "ruler ruler-small";
    BAR.max = PROGRESS_MAX_PERCENT;
    BAR.value = Number(book.progress_percent) || 0;
    BAR.setAttribute("aria-label", "Reading progress");
    return BAR;
}

/**
 * Creates one part of the card's text.
 * @param className - Part class.
 * @param text - Part text.
 * @returns Configured span element.
 */
function cardTextNode(className: string, text: string): HTMLSpanElement {
    const SPAN = document.createElement("span");
    SPAN.className = className;
    SPAN.textContent = text;
    return SPAN;
}

/**
 * Creates a label over its value. A value with a remark takes a row of its own.
 * @param label - What the value is.
 * @param value - The value.
 * @returns Configured pair.
 */
function cardFactNode(label: string, value: string): HTMLDivElement {
    const FACT = document.createElement("div");
    FACT.className = "pair";
    FACT.classList.toggle("is-wide", value.includes(" · "));
    FACT.append(cardTextNode("", label), cardTextNode("", value));
    return FACT;
}

/**
 * Appends blocker navigation metadata when available.
 * @param facts - Facts wrapper element.
 * @param book - Book model whose blocker metadata is rendered.
 * @param context - Shared render context for cross-book lookups.
 */
function appendBlockerButton(
    facts: HTMLDivElement,
    book: Book,
    context: CardRenderContext,
): void {
    if (!context.showBlockerMeta) {
        return;
    }
    const BLOCKER = blockerMeta(book, context.titleById);
    if (BLOCKER === null) {
        return;
    }
    facts.append(afterBookLinkButton(BLOCKER, scrollToBookCard));
}

/**
 * Builds the status and progress of one book card.
 * @param book - Book model used for progress and word labels.
 * @param context - Shared render context for metadata options.
 * @returns Configured stats wrapper element.
 */
function cardStatsNode(book: Book, context: CardRenderContext): HTMLDivElement {
    const STATS = document.createElement("div");
    STATS.className = "book-stats";
    STATS.append(cardStatusNode(book.status));
    if (showsProgress(book)) {
        STATS.append(
            cardTextNode("book-percent", percentLabel(book)),
            cardProgressNode(book),
            cardTextNode("book-pages", pagesLabel(book)),
        );
    }
    if (context.showWordCount) {
        STATS.append(cardTextNode("book-words", wordsLabel(book)));
    }
    return STATS;
}

/**
 * Builds the dates, shelf, and place in the queue of one book card.
 * @param book - Book model to describe.
 * @param context - Shared render context for metadata options and lookups.
 * @returns Configured facts wrapper element.
 */
function cardFactsNode(book: Book, context: CardRenderContext): HTMLDivElement {
    const FACTS = document.createElement("div");
    FACTS.className = "book-facts";
    FACTS.append(
        cardFinishNode(book, context),
        ...bookFacts(book, {
            finishDate: context.finishDateByBookId[book.book_id],
            showShelfMeta: context.showShelfMeta,
        }).map(({ label, value }) => cardFactNode(label, value)),
    );
    appendBlockerButton(FACTS, book, context);
    return FACTS;
}

/**
 * Creates the metadata column for a book card.
 * @param args - Metadata render inputs for the current book card.
 * @returns Configured metadata container.
 */
function cardMetaNode({
    book,
    bookId,
    context,
    title,
}: CardMetaNodeArgs): HTMLDivElement {
    const META = document.createElement("div");
    META.className = "book-meta";
    const HEADING = document.createElement("div");
    HEADING.append(cardHeadingNode(title), cardSubtitleNode(book));
    META.append(
        HEADING,
        cardStatsNode(book, context),
        cardFactsNode(book, context),
        cardActionsNode(bookId, title),
    );
    return META;
}

/**
 * Creates the mass-edit selection checkbox when mass edit is active.
 * @param bookId - Book identifier bound to the checkbox.
 * @param context - Shared render context holding mass-edit state.
 * @returns Configured checkbox label or `null` when mass edit is inactive.
 */
function massEditSelectNode(
    bookId: string,
    title: string,
    context: CardRenderContext,
): HTMLLabelElement | null {
    if (context.massEdit?.active !== true) {
        return null;
    }
    const LABEL = document.createElement("label");
    LABEL.className = "book-mass-select-control";
    const INPUT = document.createElement("input");
    INPUT.type = "checkbox";
    INPUT.className = "book-mass-select";
    INPUT.dataset.bookId = bookId;
    INPUT.checked = context.massEdit.selectedBookIds.has(bookId);
    INPUT.setAttribute("aria-label", `Select ${title} for mass edit`);
    LABEL.append(INPUT);
    return LABEL;
}

/**
 * Toggles mass-edit classes on a card root.
 * @param card - Card root element to update.
 * @param bookId - Book identifier used for selection lookup.
 * @param context - Shared render context holding mass-edit state.
 */
function applyMassEditState(
    card: HTMLElement,
    bookId: string,
    context: CardRenderContext,
): void {
    const ACTIVE = context.massEdit?.active === true;
    card.classList.toggle(MASS_EDITABLE_CLASS, ACTIVE);
    card.classList.toggle(
        MASS_SELECTED_CLASS,
        context.massEdit?.selectedBookIds.has(bookId) === true,
    );
}

/**
 * Creates a full book card node including cover, metadata, and actions.
 * @param book - Book model to render.
 * @param context - Shared render context for cross-book metadata.
 * @returns Rendered book card element.
 */
export function createCardNode(
    book: Book,
    context: CardRenderContext,
): HTMLElement {
    const BOOK_ID = String(book.book_id || "");
    const TITLE = String(book.title || "Untitled");
    const CARD = cardRootNode(book, BOOK_ID);
    const COVER_BUTTON = coverButtonForBook(book, TITLE);
    const META = cardMetaNode({ book, bookId: BOOK_ID, context, title: TITLE });
    const MASS_SELECT = massEditSelectNode(BOOK_ID, TITLE, context);
    applyMassEditState(CARD, BOOK_ID, context);
    if (MASS_SELECT !== null) {
        CARD.append(MASS_SELECT);
    }
    CARD.append(COVER_BUTTON, META);
    return CARD;
}

/**
 * Renders the Today carousel track DOM and selected-book presentation.
 */
import { createCover } from "../../books/cover-node.ts";
import { el } from "../../dom.ts";
import type { TodayCarouselModel } from "./today_carousel_model.ts";

const ADD_BOOK_ITEM_ID = "__today-add-book__";
const ADD_BOOK_ONLY_TRACK_CLASS = "is-add-book-only";
const ADD_BOOK_LABEL = "Add book to Today";
const ADD_BOOK_TEXT = "Add Book";

type TodayCarouselTrackBook = TodayCarouselModel["books"][number];

/**
 * Scrolls the carousel track so the selected book is centered when possible.
 * @param track - Carousel track element.
 * @param bookId - Selected book id.
 */
function centerBookInTrack(track: HTMLElement, bookId: string): void {
    if (bookId === "") {
        return;
    }
    const NODE = track.querySelector<HTMLElement>(`[data-book-id="${bookId}"]`);
    if (!(NODE instanceof HTMLElement)) {
        return;
    }
    const TRACK_RECT = track.getBoundingClientRect();
    const NODE_RECT = NODE.getBoundingClientRect();
    const NODE_CENTER =
        NODE_RECT.left -
        TRACK_RECT.left +
        track.scrollLeft +
        NODE_RECT.width / 2;
    const TARGET_LEFT = Math.max(0, NODE_CENTER - TRACK_RECT.width / 2);
    const TRACK_ELEMENT = track;
    TRACK_ELEMENT.scrollLeft = Math.round(TARGET_LEFT);
}

/**
 * Returns button items currently rendered in the carousel track.
 * @param track - Carousel track element.
 * @returns Track item buttons in DOM order.
 */
function carouselItems(track: HTMLElement): HTMLButtonElement[] {
    return Array.from(track.children).filter(
        (node): node is HTMLButtonElement => node instanceof HTMLButtonElement,
    );
}

/** Describes what an item shows, so it is redrawn only when that changes. */
function itemContent(book: TodayCarouselTrackBook): string {
    return [
        book.bookId,
        book.title,
        book.author,
        book.coverSrc,
        minutesText(book),
        isBookComplete(book),
    ].join("|");
}

function isBookComplete(book: TodayCarouselTrackBook): boolean {
    return (
        book.sessions.length > 0 &&
        book.sessions.every((session) => session.completed)
    );
}

function minutesText(book: TodayCarouselTrackBook): string {
    return `${book.targetRow.minutes} min`;
}

/** Checks whether the items already stand for these books, in this order. */
function showsBooks(
    items: HTMLButtonElement[],
    expectedIds: string[],
): boolean {
    if (items.length !== expectedIds.length) {
        return false;
    }
    return expectedIds.every((bookId, index) => {
        return items[index]?.dataset.bookId === bookId;
    });
}

function buildAddBookItem(onAddBook: () => void): HTMLButtonElement {
    const ITEM = document.createElement("button");
    ITEM.type = "button";
    ITEM.className = "item itinerary-item itinerary-add";
    ITEM.dataset.bookId = ADD_BOOK_ITEM_ID;
    ITEM.setAttribute("role", "option");
    ITEM.setAttribute("aria-label", ADD_BOOK_LABEL);
    ITEM.onclick = () => {
        onAddBook();
    };

    const ICON = document.createElement("span");
    ICON.className = "icon icon-plus";
    ICON.setAttribute("aria-hidden", "true");
    ITEM.append(ICON, itemText("itinerary-add-text", ADD_BOOK_TEXT));
    return ITEM;
}

function addBookOnlyTrackState(
    model: TodayCarouselModel,
    onAddBook?: () => void,
): boolean {
    return model.books.length === 0 && onAddBook !== undefined;
}

function syncTrackLayout(
    track: HTMLElement,
    model: TodayCarouselModel,
    onAddBook?: () => void,
): void {
    const IS_ADD_BOOK_ONLY = addBookOnlyTrackState(model, onAddBook);
    track.classList.toggle(ADD_BOOK_ONLY_TRACK_CLASS, IS_ADD_BOOK_ONLY);
    if (IS_ADD_BOOK_ONLY) {
        track.scrollLeft = 0;
    }
}

function expectedIds(
    books: TodayCarouselTrackBook[],
    onAddBook?: () => void,
): string[] {
    const IDS = books.map((book) => book.bookId);
    if (onAddBook !== undefined) {
        IDS.push(ADD_BOOK_ITEM_ID);
    }
    return IDS;
}

function itemText(className: string, text: string): HTMLSpanElement {
    const NODE = document.createElement("span");
    NODE.className = className;
    NODE.textContent = text;
    return NODE;
}

function itemDetails(book: TodayCarouselTrackBook): HTMLSpanElement {
    const DETAILS = document.createElement("span");
    DETAILS.className = "itinerary-text";
    DETAILS.append(
        itemText("itinerary-title", book.title),
        itemText("itinerary-author", book.author),
        itemText("itinerary-minutes", minutesText(book)),
    );
    return DETAILS;
}

/** Redraws an item in place, so a click already under way still lands on it. */
function fillItem(item: HTMLButtonElement, book: TodayCarouselTrackBook): void {
    const CONTENT = itemContent(book);
    if (item.dataset["content"] === CONTENT) {
        return;
    }
    item.dataset["content"] = CONTENT;
    item.classList.toggle("is-done", isBookComplete(book));
    item.setAttribute("aria-label", `${book.title} by ${book.author}`);
    const COVER = createCover({
        loading: "lazy",
        src: book.coverSrc,
        title: book.title,
    });
    item.replaceChildren(COVER, itemDetails(book));
}

/**
 * Builds a single clickable itinerary item for a book.
 * @param book - Book model shown in the itinerary.
 * @param selectBook - Selection callback for the item.
 * @returns Button element for the carousel track.
 */
function buildCarouselItem(
    book: TodayCarouselTrackBook,
    selectBook: (bookId: string) => void,
): HTMLButtonElement {
    const ITEM = document.createElement("button");
    ITEM.type = "button";
    ITEM.className = "item itinerary-item";
    ITEM.dataset.bookId = book.bookId;
    ITEM.setAttribute("role", "option");
    ITEM.onclick = () => {
        selectBook(book.bookId);
    };
    fillItem(ITEM, book);
    return ITEM;
}

/**
 * Reconciles itinerary items with the current books.
 * @param options - Track, books, and selection callbacks.
 */
function renderTrackItems(options: {
    onAddBook?: () => void;
    selectBook: (bookId: string) => void;
    books: TodayCarouselTrackBook[];
    track: HTMLElement;
}): void {
    const ITEMS = carouselItems(options.track);
    if (showsBooks(ITEMS, expectedIds(options.books, options.onAddBook))) {
        for (const [INDEX, BOOK] of options.books.entries()) {
            const ITEM = ITEMS[INDEX];
            if (ITEM !== undefined) {
                fillItem(ITEM, BOOK);
            }
        }
        return;
    }
    const NODES = options.books.map((book) => {
        return buildCarouselItem(book, options.selectBook);
    });
    if (options.onAddBook !== undefined) {
        NODES.push(buildAddBookItem(options.onAddBook));
    }
    options.track.replaceChildren(...NODES);
}

/**
 * Marks the selected item in the rendered track.
 * @param track - Carousel track element.
 * @param selectedBookId - Selected book id.
 */
function applySelectedItemState(
    track: HTMLElement,
    selectedBookId: string,
): void {
    for (const ITEM of carouselItems(track)) {
        const IS_SELECTED = ITEM.dataset.bookId === selectedBookId;
        ITEM.classList.toggle("is-selected", IS_SELECTED);
        ITEM.setAttribute("aria-selected", String(IS_SELECTED));
    }
}

/**
 * Renders the Today carousel track contents and selected-book visuals.
 * @param model - Current carousel model.
 * @param selectBook - Selection callback for clicking carousel items.
 */
export function renderTrackState(
    model: TodayCarouselModel,
    selectBook: (bookId: string) => void,
    onAddBook?: () => void,
): void {
    const TRACK = el<HTMLElement>("todayCarouselTrack");
    renderTrackItems({
        books: model.books,
        track: TRACK,
        onAddBook,
        selectBook,
    });
    syncTrackLayout(TRACK, model, onAddBook);

    applySelectedItemState(TRACK, model.selectedBookId);

    requestAnimationFrame(() => {
        centerBookInTrack(TRACK, model.selectedBookId);
    });
}

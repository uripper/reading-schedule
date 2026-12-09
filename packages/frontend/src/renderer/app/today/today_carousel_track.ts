/**
 * Renders and binds Today carousel track navigation.
 */
import { el } from "../../dom.ts";
import type { TodayCarouselModel } from "./today_carousel_model.ts";
import { renderTrackState } from "./today_carousel_track_render.ts";

const EMPTY_INDEX = -1;
const HOME_INDEX = 0;
const STEP_PREVIOUS = -1;
const STEP_NEXT = 1;
const SWIPE_MIN_PX = 40;

/**
 * Callback used when the carousel selects a different book.
 */
type SelectTodayBook = (bookId: string) => void;

type TrackNavigationActions = {
    selectPrevious(this: void): void;
    selectNext(this: void): void;
};

/**
 * Wraps a carousel index while moving left or right through the book list.
 * @param index - Current selected index.
 * @param delta - Signed movement amount.
 * @param total - Total selectable books.
 * @returns Adjacent index, wrapping between the first and last books.
 */
function adjacentIndex(index: number, delta: number, total: number): number {
    if (total <= 0) {
        return HOME_INDEX;
    }
    return (index + delta + total) % total;
}

/**
 * Resolves the currently selected book index for navigation actions.
 * @param model - Current carousel model.
 * @returns Selected index or `0` when the selection is unavailable.
 */
function selectedIndex(model: TodayCarouselModel): number {
    const INDEX = model.books.findIndex((book) => {
        return book.bookId === model.selectedBookId;
    });
    if (INDEX === EMPTY_INDEX) {
        return HOME_INDEX;
    }
    return INDEX;
}

function bookIdAt(model: TodayCarouselModel, index: number): string | null {
    const BOOK = model.books[index];
    if (BOOK === undefined) {
        return null;
    }
    return BOOK.bookId;
}

function moveSelection(
    model: TodayCarouselModel,
    selectBook: SelectTodayBook,
    delta: number,
): void {
    if (!model.books.length) {
        return;
    }
    const CURRENT_INDEX = selectedIndex(model);
    const NEXT_INDEX = adjacentIndex(CURRENT_INDEX, delta, model.books.length);
    if (NEXT_INDEX === CURRENT_INDEX) {
        return;
    }
    const BOOK_ID = bookIdAt(model, NEXT_INDEX);
    if (BOOK_ID === null) {
        return;
    }
    selectBook(BOOK_ID);
}

function selectEdgeBook(
    model: TodayCarouselModel,
    selectBook: SelectTodayBook,
    index: number,
): boolean {
    if (!model.books.length) {
        return false;
    }
    const BOOK_ID = bookIdAt(model, index);
    if (BOOK_ID === null) {
        return false;
    }
    selectBook(BOOK_ID);
    return true;
}

function handleArrowKey(
    event: KeyboardEvent,
    actions: TrackNavigationActions,
): boolean {
    if (event.key === "ArrowLeft") {
        event.preventDefault();
        actions.selectPrevious();
        return true;
    }
    if (event.key === "ArrowRight") {
        event.preventDefault();
        actions.selectNext();
        return true;
    }
    return false;
}

function handleEdgeKey(
    event: KeyboardEvent,
    model: TodayCarouselModel,
    selectBook: SelectTodayBook,
): boolean {
    if (event.key === "Home") {
        event.preventDefault();
        return selectEdgeBook(model, selectBook, HOME_INDEX);
    }
    if (event.key === "End") {
        event.preventDefault();
        return selectEdgeBook(model, selectBook, model.books.length - 1);
    }
    return false;
}

function bindTrackKeydown(args: {
    track: HTMLElement;
    model: TodayCarouselModel;
    selectBook: SelectTodayBook;
    actions: TrackNavigationActions;
}): void {
    const TRACK = args.track;
    TRACK.onkeydown = (event) => {
        if (handleArrowKey(event, args.actions)) {
            return;
        }
        handleEdgeKey(event, args.model, args.selectBook);
    };
}

/** Moves the selection when the reader swipes the artwork sideways. */
function bindArtworkSwipe(actions: TrackNavigationActions): void {
    const ARTWORK = document.getElementById("todayArtwork");
    if (ARTWORK === null) {
        return;
    }
    let start: { x: number; y: number } | null = null;
    ARTWORK.onpointerdown = (event) => {
        start = null;
        if (event.pointerType !== "mouse") {
            start = { x: event.clientX, y: event.clientY };
        }
    };
    ARTWORK.onpointerup = (event) => {
        if (start === null) {
            return;
        }
        const ACROSS = event.clientX - start.x;
        const DOWN = event.clientY - start.y;
        start = null;
        if (Math.abs(ACROSS) < Math.max(SWIPE_MIN_PX, Math.abs(DOWN))) {
            return;
        }
        if (ACROSS < 0) {
            actions.selectNext();
            return;
        }
        actions.selectPrevious();
    };
}

function carouselNavigationActions(
    model: TodayCarouselModel,
    selectBook: SelectTodayBook,
): TrackNavigationActions {
    return {
        selectNext: (): void => {
            moveSelection(model, selectBook, STEP_NEXT);
        },
        selectPrevious: (): void => {
            moveSelection(model, selectBook, STEP_PREVIOUS);
        },
    };
}

/**
 * Binds arrow keys and swipes for the Today carousel.
 * @param model - Current carousel model.
 * @param selectBook - Selection callback for moving between books.
 */
export function bindCarouselNavigation(
    model: TodayCarouselModel,
    selectBook: SelectTodayBook,
): void {
    const TRACK = el<HTMLElement>("todayCarouselTrack");
    const ACTIONS = carouselNavigationActions(model, selectBook);
    bindArtworkSwipe(ACTIONS);
    bindTrackKeydown({
        actions: ACTIONS,
        model,
        selectBook,
        track: TRACK,
    });
}

/**
 * Renders the Today carousel track contents and selected-book visuals.
 * @param model - Current carousel model.
 * @param selectBook - Selection callback for clicking carousel items.
 */
export function renderCarouselTrack(
    model: TodayCarouselModel,
    selectBook: SelectTodayBook,
    onAddBook?: () => void,
): void {
    renderTrackState(model, selectBook, onAddBook);
}

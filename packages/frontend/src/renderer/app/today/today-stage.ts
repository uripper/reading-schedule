/** Shows the selected book's landscape and cover on the Today stage. */
import type { Book } from "../../../types/types.ts";
import { createBookArtwork } from "../../artwork/book-artwork.ts";
import type { BookArtwork } from "../../artwork/book-artwork.ts";
import { createCover, whenCoverSized } from "../../books/cover-node.ts";
import type {
    TodayCarouselActiveItem,
    TodayCarouselBookItem,
    TodayCarouselModel,
} from "./today_carousel_model.ts";

const CANVAS_ID = "todayArtworkCanvas";
const COVER_ID = "todayStageCover";
const LEAVING_CLASS = "is-leaving";
/** How long the last cover may stand in for one that is still loading. */
const STAND_IN_MS = 400;

let artwork: BookArtwork | null = null;
let arrival = new AbortController();

function isCanvas(node: HTMLElement | null): node is HTMLCanvasElement {
    return node?.tagName === "CANVAS";
}

/** Starts the artwork the first time the stage is drawn. */
function stageArtwork(): BookArtwork | null {
    const CANVAS = document.getElementById(CANVAS_ID);
    if (artwork === null && isCanvas(CANVAS)) {
        artwork = createBookArtwork(CANVAS);
    }
    return artwork;
}

function showArtwork(active: TodayCarouselActiveItem | null): void {
    if (active === null) {
        stageArtwork()?.show(null);
        return;
    }
    stageArtwork()?.show(
        {
            author: active.book.author,
            pagesTotal: active.pagesTotal,
            title: active.book.title,
        },
        active.book.coverSrc,
    );
}

/** Lets a settled cover play its exit; one still arriving goes at once. */
function dismissCovers(holder: HTMLElement): void {
    for (const COVER of holder.querySelectorAll<HTMLElement>(".cover")) {
        if (COVER.classList.contains(LEAVING_CLASS)) {
            COVER.remove();
            continue;
        }
        COVER.classList.add(LEAVING_CLASS);
        for (const EVENT of ["animationend", "animationcancel"]) {
            COVER.addEventListener(EVENT, () => {
                COVER.remove();
            });
        }
    }
}

/** Swaps the cover only when the book or its image changed. */
function showCover(active: TodayCarouselActiveItem | null): void {
    const HOLDER = document.getElementById(COVER_ID);
    if (HOLDER === null) {
        return;
    }
    const KEY = coverKey(active);
    if (HOLDER.dataset["cover"] === KEY) {
        return;
    }
    HOLDER.dataset["cover"] = KEY;
    arrival.abort();
    arrival = new AbortController();
    if (active === null) {
        dismissCovers(HOLDER);
        return;
    }
    bringCover(HOLDER, stageCover(active), arrival.signal);
}

function stageCover(active: TodayCarouselActiveItem): HTMLElement {
    const COVER = createCover({
        artwork: {
            author: active.book.author,
            pagesTotal: active.pagesTotal,
            title: active.book.title,
        },
        loading: "eager",
        src: active.book.coverSrc,
        title: active.book.title,
    });
    COVER.classList.add("cover-hero", "cover-tilt");
    return COVER;
}

/** Swaps covers once the new one's size is known, so it never changes on show. */
function bringCover(
    holder: HTMLElement,
    cover: HTMLElement,
    signal: AbortSignal,
): void {
    const STAND_IN = setTimeout(() => {
        dismissCovers(holder);
    }, STAND_IN_MS);
    signal.addEventListener("abort", () => {
        clearTimeout(STAND_IN);
    });
    whenCoverSized(cover, signal, () => {
        clearTimeout(STAND_IN);
        dismissCovers(holder);
        holder.append(cover);
    });
}

function coverKey(active: TodayCarouselActiveItem | null): string {
    if (active === null) {
        return "";
    }
    return `${active.book.bookId}|${active.book.coverSrc}|${active.book.title}`;
}

/** Draws the stage for the selected session, or an empty landscape without one. */
export function renderTodayStage(active: TodayCarouselActiveItem | null): void {
    showArtwork(active);
    showCover(active);
}

/** Readies the other books' landscapes, those beside the selected one first. */
export function prewarmTodayStage(
    model: TodayCarouselModel,
    library: readonly Book[],
): void {
    const ENTRIES = new Map(library.map((book) => [book.book_id, book]));
    const IDENTITIES = neighbours(model.books, model.selectedBookId).map(
        (book) => ({
            author: book.author,
            pagesTotal: ENTRIES.get(book.bookId)?.pages_total ?? null,
            title: book.title,
        }),
    );
    artwork?.prewarm(IDENTITIES);
}

/** Orders the other books by their distance from the selected one. */
function neighbours(
    books: readonly TodayCarouselBookItem[],
    selectedBookId: string,
): TodayCarouselBookItem[] {
    const SELECTED = books.findIndex((book) => book.bookId === selectedBookId);
    const distance = (book: TodayCarouselBookItem): number =>
        Math.abs(books.indexOf(book) - SELECTED);
    return books
        .filter((book) => book.bookId !== selectedBookId)
        .toSorted((left, right) => distance(left) - distance(right));
}

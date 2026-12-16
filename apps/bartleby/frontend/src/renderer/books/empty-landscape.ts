/** Draws open country where the shelves will be, until there are books to show. */
import { createBookArtwork } from "../artwork/book-artwork.ts";
import type { BookArtwork } from "../artwork/book-artwork.ts";

const CANVAS_ID = "booksEmptyLandscape";
const CARTOGRAPHER = "Bartleby";

let artwork: BookArtwork | null = null;

function isCanvas(node: HTMLElement | null): node is HTMLCanvasElement {
    return node?.tagName === "CANVAS";
}

export function showEmptyLibraryLandscape(): void {
    const CANVAS = document.getElementById(CANVAS_ID);
    if (artwork === null && isCanvas(CANVAS)) {
        artwork = createBookArtwork(CANVAS);
    }
    artwork?.show({ author: CARTOGRAPHER, pagesTotal: null, title: "Library" });
}

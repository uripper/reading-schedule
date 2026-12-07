/** Draws open country where the month will be, until something is planned. */
import { createBookArtwork } from "../artwork/book-artwork.ts";

const CARTOGRAPHER = "Bartleby";
const CANVAS_CLASS = "calendar-landscape";

/** Fills the calendar with a landscape above the message. */
export function showEmptyLandscape(calendar: HTMLElement, text: string): void {
    if (calendar.querySelector(`.${CANVAS_CLASS}`) !== null) {
        return;
    }
    const CANVAS = document.createElement("canvas");
    CANVAS.className = CANVAS_CLASS;
    CANVAS.setAttribute("aria-hidden", "true");
    const MESSAGE = document.createElement("p");
    MESSAGE.className = "empty";
    MESSAGE.textContent = text;
    calendar.replaceChildren(CANVAS, MESSAGE);
    createBookArtwork(CANVAS).show({
        author: CARTOGRAPHER,
        pagesTotal: null,
        title: text,
    });
}

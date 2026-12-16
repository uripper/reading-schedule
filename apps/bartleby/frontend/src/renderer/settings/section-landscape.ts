/** Draws the landscape beside the open Settings section, grown from its name. */
import { createBookArtwork } from "../artwork/book-artwork.ts";
import type { BookArtwork } from "../artwork/book-artwork.ts";

const CANVAS_ID = "settingsArtworkCanvas";
const CARTOGRAPHER = "Bartleby";

let artwork: BookArtwork | null = null;

function isCanvas(node: HTMLElement | null): node is HTMLCanvasElement {
    return node?.tagName === "CANVAS";
}

function sectionArtwork(): BookArtwork | null {
    const CANVAS = document.getElementById(CANVAS_ID);
    if (artwork === null && isCanvas(CANVAS)) {
        artwork = createBookArtwork(CANVAS);
    }
    return artwork;
}

/**
 * Redraws the land for a section.
 * @param section - Section id.
 */
export function showSectionLandscape(section: string): void {
    sectionArtwork()?.show({
        author: CARTOGRAPHER,
        pagesTotal: null,
        title: section,
    });
}

/** Sets the book being edited on its own landscape, as Today does with its session. */
import type { Book, BookFormRefs } from "../../types/types.ts";
import { rememberCoverImage } from "../artwork/artwork-cover-colors.ts";
import { createArtworkCover } from "../artwork/artwork-cover.ts";
import { createBookArtwork } from "../artwork/book-artwork.ts";
import type { ArtworkIdentity, BookArtwork } from "../artwork/book-artwork.ts";
import { createCover } from "./cover-node.ts";
import { takeImageShape } from "./cover-shapes.ts";
import { bookCoverSrc } from "./model-normalize.ts";
import { toOptionalInt } from "./utils.ts";

const CANVAS_ID = "bookArtworkCanvas";
const COVER_PANEL_ID = "bookCoverPanel";
const COVER_TITLE_ID = "bookCoverTitle";
const COVER_FAN_ID = "bookCoverFan";
const MAX_FANNED_COVERS = 3;

let artwork: BookArtwork | null = null;

function isCanvas(node: HTMLElement | null): node is HTMLCanvasElement {
    return node?.tagName === "CANVAS";
}

/** Starts the artwork the first time the dialog opens. */
function stageArtwork(): BookArtwork | null {
    const CANVAS = document.getElementById(CANVAS_ID);
    if (artwork === null && isCanvas(CANVAS)) {
        artwork = createBookArtwork(CANVAS);
    }
    return artwork;
}

/** A book needs a title before it has a landscape of its own. */
function formIdentity(refs: BookFormRefs): ArtworkIdentity | null {
    const TITLE = refs.titleInput.value.trim();
    if (TITLE === "") {
        return null;
    }
    return {
        author: refs.author.value.trim(),
        pagesTotal: toOptionalInt(refs.pagesTotalInput.value),
        title: TITLE,
    };
}

/** Grows the landscape a book without an image wears. */
function dressCover(refs: BookFormRefs): void {
    const PANEL = document.getElementById(COVER_PANEL_ID);
    PANEL?.querySelector("canvas")?.remove();
    PANEL?.prepend(
        createArtworkCover(
            formIdentity(refs) ?? {
                author: "",
                pagesTotal: null,
                title: refs.titleInput.placeholder,
            },
        ),
    );
}

/** Prints the typed title on the blank cover that waits under the image. */
function printCoverTitle(refs: BookFormRefs): void {
    const NODE = document.getElementById(COVER_TITLE_ID);
    if (NODE !== null) {
        NODE.textContent =
            refs.titleInput.value.trim() || refs.titleInput.placeholder;
    }
}

function fanCovers(books: readonly Book[]): void {
    const COVERS = books.slice(0, MAX_FANNED_COVERS).map((book) =>
        createCover({
            artwork: {
                author: book.author,
                pagesTotal: book.pages_total,
                title: book.title,
            },
            loading: "lazy",
            src: bookCoverSrc(book),
            title: book.title,
        }),
    );
    document.getElementById(COVER_FAN_ID)?.replaceChildren(...COVERS);
}

/** Draws the stage for the book in the form. */
export function renderBookDialogStage(refs: BookFormRefs): void {
    printCoverTitle(refs);
    dressCover(refs);
    fanCovers([]);
    stageArtwork()?.show(formIdentity(refs), coverPreviewSource(refs));
}

function coverPreviewSource(refs: BookFormRefs): string {
    if (refs.coverPreview.classList.contains("is-empty")) {
        return "";
    }
    return refs.coverPreview.currentSrc || refs.coverPreview.src || "";
}

/** Draws the stage for books edited together: their covers on open ground. */
export function renderBulkDialogStage(books: readonly Book[]): void {
    fanCovers(books);
    stageArtwork()?.show(null);
}

function onCoverPreviewLoad(refs: BookFormRefs): void {
    const { coverPreview } = refs;
    const panel = document.getElementById(COVER_PANEL_ID);
    if (panel !== null) {
        takeImageShape(panel, coverPreview);
    }
    const identity = formIdentity(refs);
    const source = coverPreviewSource(refs);
    if (identity !== null && source !== "") {
        setTimeout(() => rememberCoverImage(identity, source, coverPreview), 0);
        stageArtwork()?.show(identity, source);
    }
}

/** Lets the cover and landscape follow the form while a book is described. */
export function bindBookDialogStage(refs: BookFormRefs): void {
    const { author, coverPreview, pagesTotalInput, titleInput } = refs;
    titleInput.addEventListener("input", () => {
        printCoverTitle(refs);
    });
    for (const INPUT of [titleInput, author, pagesTotalInput]) {
        INPUT.addEventListener("change", () => {
            if (!titleInput.disabled) {
                renderBookDialogStage(refs);
            }
        });
    }
    coverPreview.addEventListener("load", () => {
        onCoverPreviewLoad(refs);
    });
    coverPreview.addEventListener("error", () => {
        coverPreview.classList.add("is-empty");
    });
}

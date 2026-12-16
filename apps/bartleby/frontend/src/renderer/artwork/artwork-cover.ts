/** Draws a book's landscape as its cover, while the cover is in view. */
import { RecentCache } from "./artwork-cache.ts";
import type { ArtworkCanvas } from "./artwork-layer.ts";
import { artworkKey } from "./artwork-seed.ts";
import type { ArtworkIdentity } from "./artwork-seed.ts";
import { thumbnailFor } from "./artwork-thumbnail.ts";

type Picture = ArtworkCanvas | ImageBitmap;

/** Enough for a screen of covers to survive the library being redrawn. */
const CACHED_BYTES = 24 * 1024 * 1024;
const BYTES_PER_PIXEL = 4;
const VIEW_MARGIN = "200px";

const IDENTITIES = new WeakMap<Element, ArtworkIdentity>();
const PICTURES = new RecentCache<Picture>(
    CACHED_BYTES,
    ({ height, width }) => height * width * BYTES_PER_PIXEL,
);
/** Covers in view that still need drawing, in the order they arrived. */
const WAITING = new Set<HTMLCanvasElement>();
let observer: IntersectionObserver | null = null;
let isDrawing = false;

function pictureKey(
    canvas: HTMLCanvasElement,
    identity: ArtworkIdentity,
): string {
    return `${artworkKey(identity)}|${canvas.clientWidth}x${canvas.clientHeight}`;
}

function put(canvas: HTMLCanvasElement, picture: Picture): void {
    const target = canvas;
    target.width = picture.width;
    target.height = picture.height;
    target.getContext("2d")?.drawImage(picture, 0, 0);
    observer?.unobserve(target);
}

async function draw(canvas: HTMLCanvasElement): Promise<void> {
    const identity = IDENTITIES.get(canvas);
    if (identity === undefined) {
        return;
    }
    const key = pictureKey(canvas, identity);
    const picture = PICTURES.get(key) ?? (await thumbnailFor(canvas, identity));
    if (picture !== null) {
        PICTURES.put(key, picture);
        put(canvas, picture);
    }
}

/** Draws one cover at a time, so those scrolled past are never drawn. */
function drawNext(): void {
    const [canvas] = WAITING;
    if (isDrawing || canvas === undefined) {
        return;
    }
    WAITING.delete(canvas);
    isDrawing = true;
    draw(canvas)
        .finally(() => {
            isDrawing = false;
            drawNext();
        })
        .catch((error: unknown) => {
            throw new Error("A cover's landscape could not be drawn.", {
                cause: error,
            });
        });
}

/** Covers drawn before are shown at once, without joining the queue. */
function meet(canvas: HTMLCanvasElement): void {
    const identity = IDENTITIES.get(canvas);
    const picture = identity && PICTURES.get(pictureKey(canvas, identity));
    if (picture) {
        put(canvas, picture);
    } else {
        WAITING.add(canvas);
    }
}

function handleEntries(entries: readonly IntersectionObserverEntry[]): void {
    for (const { isIntersecting, target } of entries) {
        if (target instanceof HTMLCanvasElement) {
            if (isIntersecting) {
                meet(target);
            } else {
                WAITING.delete(target);
            }
        }
    }
    drawNext();
}

export function createArtworkCover(
    identity: ArtworkIdentity,
): HTMLCanvasElement {
    const canvas = document.createElement("canvas");
    canvas.setAttribute("aria-hidden", "true");
    if (typeof IntersectionObserver === "function") {
        observer ??= new IntersectionObserver(handleEntries, {
            rootMargin: VIEW_MARGIN,
        });
        IDENTITIES.set(canvas, identity);
        observer.observe(canvas);
    }
    return canvas;
}

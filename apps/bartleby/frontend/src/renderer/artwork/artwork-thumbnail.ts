/** Draws a small, still artwork in place of a missing book cover. */
import { artworkPixelFrame } from "./artwork-frame.ts";
import type { ArtworkCanvas } from "./artwork-layer.ts";
import type { ArtworkIdentity } from "./artwork-seed.ts";
import {
    artworkWorker,
    studioOnPage,
    supportsWorker,
} from "./artwork-thread.ts";

/** Resolves to the picture for a canvas's size, or null if it is hidden. */
export async function thumbnailFor(
    canvas: HTMLCanvasElement,
    identity: ArtworkIdentity,
): Promise<ArtworkCanvas | ImageBitmap | null> {
    const frame = artworkPixelFrame(canvas);
    if (frame === null) {
        return null;
    }
    const worker = supportsWorker() ? await artworkWorker() : null;
    const painter = worker ?? studioOnPage();
    return new Promise((resolve) => {
        painter.thumbnail({ frame, identity }, resolve);
    });
}

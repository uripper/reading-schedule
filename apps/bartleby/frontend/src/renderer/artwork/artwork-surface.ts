import type { PixelFrame } from "./artwork-layer.ts";
import type { ArtworkIdentity } from "./artwork-seed.ts";
/** Connects a stage's canvas to the thread that draws it. */
import type { Drawing } from "./artwork-studio.ts";
import {
    artworkWorker,
    studioOnPage,
    supportsWorker,
} from "./artwork-thread.ts";
import type { ArtworkWorker } from "./artwork-thread.ts";

export interface ArtworkSurface {
    draw(drawing: Drawing): void;
    prewarm(identities: readonly ArtworkIdentity[], frame: PixelFrame): void;
    close(): void;
}

let nextPageStage = 0;

function pageSurface(canvas: HTMLCanvasElement): ArtworkSurface | null {
    const context = canvas.getContext("2d");
    if (context === null) {
        return null;
    }
    const studio = studioOnPage();
    nextPageStage += 1;
    const stage = nextPageStage;
    studio.open(stage, context);
    return {
        close: () => {
            studio.close(stage);
        },
        draw: (drawing) => {
            studio.draw(stage, drawing);
        },
        prewarm: (identities, frame) => {
            studio.prewarm(identities, frame);
        },
    };
}

function workerSurface(
    source: HTMLCanvasElement,
    worker: ArtworkWorker,
    onLost: () => void,
): ArtworkSurface {
    const stage = worker.newId();
    const canvas = source.transferControlToOffscreen();
    worker.send({ canvas, stage, type: "open" }, [canvas]);
    const stopListening = worker.onFailure(onLost);
    return {
        close: () => {
            stopListening();
            worker.send({ stage, type: "close" });
        },
        draw: (drawing) => {
            worker.send({ drawing, stage, type: "draw" });
        },
        prewarm: (identities, frame) => {
            worker.send({ frame, identities, type: "prewarm" });
        },
    };
}

/**
 * Resolves once the canvas can be drawn on, or to null if it cannot be.
 * `onLost` is called if the canvas can never be drawn on again.
 */
export function connectSurface(
    canvas: HTMLCanvasElement,
    onLost: () => void,
): ArtworkSurface | null | Promise<ArtworkSurface | null> {
    if (!supportsWorker()) {
        return pageSurface(canvas);
    }
    return artworkWorker().then((worker) =>
        worker === null
            ? pageSurface(canvas)
            : workerSurface(canvas, worker, onLost),
    );
}

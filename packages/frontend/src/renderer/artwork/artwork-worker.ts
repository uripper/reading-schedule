/** Draws landscapes off the page's thread. */
import { samplePalette, shrinkBitmap } from "./artwork-cover-sample.ts";
import type {
    ArtworkRequest,
    ArtworkResponse,
    CoverReading,
} from "./artwork-messages.ts";
import { ArtworkStudio } from "./artwork-studio.ts";
import type { ThumbnailDrawing } from "./artwork-studio.ts";

/** The parts of a worker's global scope this worker uses. */
interface WorkerScope {
    addEventListener(
        type: "message",
        listener: (event: MessageEvent<ArtworkRequest>) => void,
    ): void;
    postMessage(message: ArtworkResponse, transfer: Transferable[]): void;
}

/** Long enough to work steadily, short enough to notice a newer request. */
const SLICE_MS = 16;

/** The page's typings describe a window where a worker has its own scope. */
function workerScope(): WorkerScope {
    return globalThis as unknown as WorkerScope;
}

const SCOPE = workerScope();
const STUDIO = new ArtworkStudio({
    defer: (callback) => {
        setTimeout(callback, 0);
    },
    now: () => performance.now(),
    sliceMs: SLICE_MS,
});

function sendThumbnail(id: number, drawing: ThumbnailDrawing): void {
    STUDIO.thumbnail(drawing, (canvas) => {
        if (canvas instanceof OffscreenCanvas) {
            const bitmap = canvas.transferToImageBitmap();
            SCOPE.postMessage({ bitmap, id, type: "thumbnail" }, [bitmap]);
        }
    });
}

async function readCover(url: string): Promise<CoverReading | null> {
    try {
        const response = await fetch(url);
        const bitmap = await createImageBitmap(await response.blob());
        const { height, width } = bitmap;
        const image = shrinkBitmap(bitmap);
        const palette = samplePalette(
            { height, image, width },
            () => new OffscreenCanvas(0, 0),
        );
        bitmap.close();
        return { palette };
    } catch {
        return null;
    }
}

async function sendCover(id: number, url: string): Promise<void> {
    const reading = await readCover(url);
    SCOPE.postMessage({ id, reading, type: "cover" }, []);
}

function handle(request: ArtworkRequest): void {
    switch (request.type) {
        case "open": {
            const context = request.canvas.getContext("2d");
            if (context !== null) {
                STUDIO.open(request.stage, context);
            }
            break;
        }
        case "close": {
            STUDIO.close(request.stage);
            break;
        }
        case "draw": {
            STUDIO.draw(request.stage, request.drawing);
            break;
        }
        case "prewarm": {
            STUDIO.prewarm(request.identities, request.frame);
            break;
        }
        case "cover": {
            sendCover(request.id, request.url).catch(reportError);
            break;
        }
        case "thumbnail": {
            sendThumbnail(request.id, request.drawing);
            break;
        }
    }
}

function canDraw(): boolean {
    return (
        typeof requestAnimationFrame === "function" &&
        new OffscreenCanvas(1, 1).getContext("2d") !== null
    );
}

if (canDraw()) {
    SCOPE.addEventListener("message", (event) => {
        handle(event.data);
    });
    SCOPE.postMessage({ type: "ready" }, []);
}

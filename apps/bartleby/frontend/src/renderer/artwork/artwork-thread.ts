/** Chooses the thread that draws artwork: a worker, or the page without one. */
import type { ArtworkCanvas } from "./artwork-layer.ts";
import type {
    ArtworkRequest,
    ArtworkResponse,
    CoverReading,
} from "./artwork-messages.ts";
import { ArtworkStudio } from "./artwork-studio.ts";
import type { ThumbnailDrawing } from "./artwork-studio.ts";

type ThumbnailReceiver = (image: ArtworkCanvas | ImageBitmap) => void;

interface PendingThumbnail {
    readonly drawing: ThumbnailDrawing;
    readonly receive: ThumbnailReceiver;
}

/** Leaves most of a frame for the page. */
const PAGE_SLICE_MS = 6;
/** A worker silent for this long is taken to be missing. */
const WORKER_START_MS = 2000;

let pageStudio: ArtworkStudio | null = null;
let workerStart: Promise<ArtworkWorker | null> | null = null;

/** Returns the studio that draws in slices on the page's own thread. */
export function studioOnPage(): ArtworkStudio {
    pageStudio ??= new ArtworkStudio({
        defer: (callback) => {
            setTimeout(callback, 0);
        },
        now: () => performance.now(),
        sliceMs: PAGE_SLICE_MS,
    });
    return pageStudio;
}

/** A worker that has answered, and so can be trusted with a canvas. */
export class ArtworkWorker {
    readonly #worker: Worker;
    readonly #thumbnails = new Map<number, PendingThumbnail>();
    readonly #covers = new Map<
        number,
        (reading: CoverReading | null) => void
    >();
    readonly #failureListeners = new Set<() => void>();
    #nextId = 0;
    #hasFailed = false;

    public constructor(worker: Worker) {
        this.#worker = worker;
        worker.addEventListener(
            "message",
            ({ data }: MessageEvent<ArtworkResponse>) => {
                if (data.type === "thumbnail") {
                    this.#thumbnails.get(data.id)?.receive(data.bitmap);
                    this.#thumbnails.delete(data.id);
                } else if (data.type === "cover") {
                    this.#covers.get(data.id)?.(data.reading);
                    this.#covers.delete(data.id);
                }
            },
        );
        worker.addEventListener("error", () => {
            this.#fail();
        });
    }

    public get hasFailed(): boolean {
        return this.#hasFailed;
    }

    public newId(): number {
        this.#nextId += 1;
        return this.#nextId;
    }

    public send(request: ArtworkRequest, transfer: Transferable[] = []): void {
        this.#worker.postMessage(request, transfer);
    }

    /** Calls back if the worker stops, and returns a way to stop listening. */
    public onFailure(listener: () => void): () => void {
        this.#failureListeners.add(listener);
        return () => {
            this.#failureListeners.delete(listener);
        };
    }

    public thumbnail(
        drawing: ThumbnailDrawing,
        receive: ThumbnailReceiver,
    ): void {
        const id = this.newId();
        this.#thumbnails.set(id, { drawing, receive });
        this.send({ drawing, id, type: "thumbnail" });
    }

    /** Resolves to null if the worker cannot read the cover's pixels. */
    public readCover(url: string): Promise<CoverReading | null> {
        return new Promise((resolve) => {
            const id = this.newId();
            this.#covers.set(id, resolve);
            this.send({ id, type: "cover", url });
        });
    }

    /** Hands everything unfinished to the page. */
    #fail(): void {
        this.#hasFailed = true;
        this.#worker.terminate();
        for (const { drawing, receive } of this.#thumbnails.values()) {
            studioOnPage().thumbnail(drawing, receive);
        }
        this.#thumbnails.clear();
        for (const settle of this.#covers.values()) {
            settle(null);
        }
        this.#covers.clear();
        for (const listener of this.#failureListeners) {
            listener();
        }
    }
}

/**
 * Resolves once the worker answers, or to null if it fails or never does.
 * A canvas cannot come back from a worker, so none is sent before then.
 */
export function awaitWorker(worker: Worker): Promise<ArtworkWorker | null> {
    return new Promise((resolve) => {
        const giveUp = (): void => {
            clearTimeout(timer);
            worker.terminate();
            resolve(null);
        };
        const timer = setTimeout(giveUp, WORKER_START_MS);
        worker.addEventListener("error", giveUp, { once: true });
        worker.addEventListener(
            "message",
            () => {
                clearTimeout(timer);
                worker.removeEventListener("error", giveUp);
                resolve(new ArtworkWorker(worker));
            },
            { once: true },
        );
    });
}

/** Whether this host can draw on a canvas from a worker at all. */
export function supportsWorker(): boolean {
    return (
        typeof Worker === "function" &&
        typeof OffscreenCanvas === "function" &&
        "transferControlToOffscreen" in HTMLCanvasElement.prototype
    );
}

/** A host's security policy may refuse a worker outright. */
async function startWorker(): Promise<ArtworkWorker | null> {
    try {
        return await awaitWorker(
            new Worker(new URL("./artwork-worker.ts", import.meta.url), {
                type: "module",
            }),
        );
    } catch {
        return null;
    }
}

/** Resolves to null where artwork has to be drawn on the page's own thread. */
export async function artworkWorker(): Promise<ArtworkWorker | null> {
    workerStart ??= startWorker();
    const worker = await workerStart;
    return worker === null || worker.hasFailed ? null : worker;
}

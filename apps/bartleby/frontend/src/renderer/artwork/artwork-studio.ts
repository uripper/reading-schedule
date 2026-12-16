/** Draws landscapes on canvases, in a page or in a worker, a slice at a time. */
import { RecentCache } from "./artwork-cache.ts";
import { copyOf, createLayer, discardLayer } from "./artwork-layer.ts";
import type {
    ArtworkCanvas,
    ArtworkContext,
    PixelFrame,
} from "./artwork-layer.ts";
import { paintArtwork, paintThumbnail } from "./artwork-painter.ts";
import type { ArtworkPalette } from "./artwork-palettes.ts";
import { artworkWork, planBytes, reliefWork } from "./artwork-plan.ts";
import type { ArtworkPlan } from "./artwork-plan.ts";
import { artworkKey } from "./artwork-seed.ts";
import type { ArtworkIdentity } from "./artwork-seed.ts";
import { playTransition, transitionLayers } from "./artwork-transition.ts";
import { sampleStep } from "./elevation-grid.ts";
import type { SampleArea } from "./elevation-grid.ts";
import { WorkQueue } from "./work-queue.ts";
import type { Work, WorkClock } from "./work-queue.ts";

/** A landscape to show on a stage. */
export interface Drawing {
    readonly identity: ArtworkIdentity | null;
    readonly frame: PixelFrame;
    readonly palette: ArtworkPalette | null;
    /** Whether it grows over the last landscape or replaces it at once. */
    readonly isAnimated: boolean;
}

/** A landscape to show in place of a book's cover. */
export interface ThumbnailDrawing {
    readonly identity: ArtworkIdentity;
    readonly frame: PixelFrame;
}

interface Stage {
    readonly target: ArtworkContext;
    stopTransition: () => void;
}

/** Plans for a dozen books at stage size; pixels are repainted from them. */
const PLAN_CACHE_BYTES = 32 * 1024 * 1024;
const THUMBNAIL_STEP_PX = 1.5;

function stageArea({ height, scale, width }: PixelFrame): SampleArea {
    return {
        height: height / scale,
        step: sampleStep(height / scale),
        width: width / scale,
    };
}

function planKey(identity: ArtworkIdentity | null, frame: PixelFrame): string {
    const book = identity === null ? "bookless" : artworkKey(identity);
    return `${book}|${frame.width}x${frame.height}@${frame.scale}`;
}

export class ArtworkStudio {
    readonly #queue: WorkQueue;
    readonly #plans = new RecentCache<ArtworkPlan>(PLAN_CACHE_BYTES, planBytes);
    readonly #stages = new Map<number, Stage>();
    #nextThumbnail = 0;

    public constructor(clock: WorkClock) {
        this.#queue = new WorkQueue(clock);
    }

    public open(id: number, target: ArtworkContext): void {
        this.#stages.set(id, { stopTransition: () => undefined, target });
    }

    public close(id: number): void {
        this.#halt(id);
        this.#stages.delete(id);
    }

    /** Draws on a stage, dropping whatever it was still drawing. */
    public draw(id: number, drawing: Drawing): void {
        const stage = this.#stages.get(id);
        if (stage !== undefined) {
            this.#halt(id);
            const key = `stage ${id}`;
            this.#queue.add(key, "urgent", this.#drawWork(stage, key, drawing));
        }
    }

    /** Plans books in order while nothing else needs drawing. */
    public prewarm(
        identities: readonly ArtworkIdentity[],
        frame: PixelFrame,
    ): void {
        this.#queue.dropIdle();
        for (const identity of identities) {
            const key = planKey(identity, frame);
            this.#queue.add(key, "idle", this.#warmWork(identity, frame));
        }
    }

    /** Paints a thumbnail and hands over its canvas. */
    public thumbnail(
        drawing: ThumbnailDrawing,
        receive: (canvas: ArtworkCanvas) => void,
    ): void {
        this.#nextThumbnail += 1;
        const key = `thumbnail ${this.#nextThumbnail}`;
        this.#queue.add(key, "urgent", this.#thumbnailWork(drawing, receive));
    }

    #halt(id: number): void {
        this.#queue.drop(`stage ${id}`);
        this.#queue.release(`stage ${id}`);
        const stage = this.#stages.get(id);
        stage?.stopTransition();
        if (stage !== undefined) {
            stage.stopTransition = () => undefined;
        }
    }

    *#planWork(
        identity: ArtworkIdentity | null,
        frame: PixelFrame,
    ): Work<ArtworkPlan> {
        const key = planKey(identity, frame);
        const cached = this.#plans.get(key);
        if (cached !== undefined) {
            return cached;
        }
        const plan = yield* artworkWork(identity, stageArea(frame));
        this.#plans.put(key, plan);
        return plan;
    }

    *#warmWork(identity: ArtworkIdentity, frame: PixelFrame): Work {
        yield* this.#planWork(identity, frame);
    }

    *#drawWork(stage: Stage, key: string, drawing: Drawing): Work {
        const geometry = yield* this.#planWork(drawing.identity, drawing.frame);
        const plan =
            drawing.palette === null
                ? geometry
                : { ...geometry, palette: drawing.palette };
        if (drawing.isAnimated) {
            yield* this.#animateWork(stage, key, { drawing, plan });
        } else {
            yield* this.#replaceWork(stage, plan, drawing.frame);
        }
    }

    *#replaceWork(stage: Stage, plan: ArtworkPlan, frame: PixelFrame): Work {
        const layer = createLayer(frame);
        if (layer !== null) {
            yield* paintArtwork(layer, plan);
            fitCanvas(stage.target.canvas, frame);
            stage.target.drawImage(layer.canvas, 0, 0);
            discardLayer(layer.canvas);
        }
    }

    *#animateWork(
        currentStage: Stage,
        key: string,
        scene: { readonly drawing: Drawing; readonly plan: ArtworkPlan },
    ): Work {
        const stage = currentStage;
        const { frame } = scene.drawing;
        const layers = yield* transitionLayers(scene.plan, frame);
        if (layers === null) {
            return;
        }
        const previous = copyOf(stage.target.canvas);
        yield;
        this.#queue.hold(key);
        fitCanvas(stage.target.canvas, frame);
        stage.stopTransition = playTransition({
            layers,
            onFinish: () => {
                this.#queue.release(key);
            },
            plan: scene.plan,
            previous,
            target: stage.target,
        });
    }

    *#thumbnailWork(
        { frame, identity }: ThumbnailDrawing,
        receive: (canvas: ArtworkCanvas) => void,
    ): Work {
        const plan = yield* reliefWork(identity, {
            ...stageArea(frame),
            step: THUMBNAIL_STEP_PX,
        });
        const layer = createLayer(frame);
        if (layer !== null) {
            yield* paintThumbnail(layer, plan);
            receive(layer.canvas);
        }
    }
}

/** Sizing a canvas clears it, so only a change of size does. */
function fitCanvas(canvas: ArtworkCanvas, frame: PixelFrame): void {
    const target = canvas;
    if (target.width !== frame.width || target.height !== frame.height) {
        target.width = frame.width;
        target.height = frame.height;
    }
}

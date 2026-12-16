/** Animates one artwork's layers over the landscape they replace. */
import { createLayer, discardLayer } from "./artwork-layer.ts";
import type {
    ArtworkCanvas,
    ArtworkContext,
    PixelFrame,
} from "./artwork-layer.ts";
import {
    paintBands,
    paintContours,
    paintHachures,
    paintStipple,
} from "./artwork-painter.ts";
import type { ArtworkPlan } from "./artwork-plan.ts";
import { ARTWORK_DURATION_MS, artworkFrame } from "./artwork-timeline.ts";
import type { ArtworkFrame } from "./artwork-timeline.ts";
import type { Work } from "./work-queue.ts";

export interface TransitionScene {
    /** Draws on canvas pixels, untransformed. */
    readonly target: ArtworkContext;
    readonly layers: TransitionLayers;
    readonly plan: ArtworkPlan;
    /** The landscape being replaced, if there is one. */
    readonly previous: ArtworkCanvas | null;
    readonly onFinish: () => void;
}

export interface TransitionLayers {
    readonly bands: ArtworkContext;
    readonly contours: ArtworkContext;
    readonly hachures: ArtworkContext;
    readonly stipple: ArtworkContext;
}

/** Paints every layer but the contours, which are drawn as they rise. */
export function* transitionLayers(
    plan: ArtworkPlan,
    frame: PixelFrame,
): Work<TransitionLayers | null> {
    const bands = createLayer(frame);
    const contours = createLayer(frame);
    const hachures = createLayer(frame);
    const stipple = createLayer(frame);
    if (!(bands && contours && hachures && stipple)) {
        return null;
    }
    yield* paintBands(bands, plan);
    yield* paintHachures(hachures, plan);
    yield* paintStipple(stipple, plan);
    return { bands, contours, hachures, stipple };
}

/** Composites a full-size layer, skipping one that would not show. */
function drawLayer(
    context: ArtworkContext,
    layer: ArtworkCanvas,
    opacity: number,
): void {
    if (opacity > 0 && layer.width > 0) {
        const target = context;
        const { height, width } = target.canvas;
        target.globalAlpha = opacity;
        target.drawImage(layer, 0, 0, width, height);
        target.globalAlpha = 1;
    }
}

function drawFrame(scene: TransitionScene, frame: ArtworkFrame): void {
    const { layers, previous, target } = scene;
    target.clearRect(0, 0, target.canvas.width, target.canvas.height);
    if (previous !== null) {
        drawLayer(target, previous, frame.previous);
    }
    drawLayer(target, layers.bands.canvas, frame.bands);
    drawLayer(target, layers.hachures.canvas, frame.hachures);
    drawLayer(target, layers.contours.canvas, Number(frame.contours > 0));
    drawLayer(target, layers.stipple.canvas, frame.stipple);
}

function discardLayers(scene: TransitionScene): void {
    for (const layer of Object.values<ArtworkContext>({ ...scene.layers })) {
        discardLayer(layer.canvas);
    }
    if (scene.previous !== null) {
        discardLayer(scene.previous);
    }
}

/** Starts the transition and returns a function that stops it early. */
export function playTransition(scene: TransitionScene): () => void {
    let startMs: number | null = null;
    let drawnLevels = 0;
    let request = 0;
    const tick = (nowMs: number): void => {
        startMs ??= nowMs;
        const elapsedMs = nowMs - startMs;
        const frame = artworkFrame(elapsedMs);
        // Contours rise through the terrain, each stroked once as it is reached.
        const to = Math.floor(frame.contours * scene.plan.contours.length);
        paintContours(scene.layers.contours, scene.plan, {
            from: drawnLevels,
            to,
        });
        drawnLevels = to;
        drawFrame(scene, frame);
        if (elapsedMs < ARTWORK_DURATION_MS) {
            request = requestAnimationFrame(tick);
        } else {
            discardLayers(scene);
            scene.onFinish();
        }
    };
    request = requestAnimationFrame(tick);
    return () => {
        cancelAnimationFrame(request);
        discardLayers(scene);
    };
}

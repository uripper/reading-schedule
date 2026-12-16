/** Paints the parts of an artwork onto canvases scaled to CSS pixels. */
import { createLayer } from "./artwork-layer.ts";
import type { ArtworkCanvas, ArtworkContext } from "./artwork-layer.ts";
import type { ArtworkPlan, ReliefPlan } from "./artwork-plan.ts";
import type { ContourLoop } from "./contours.ts";
import type { PixelTile } from "./terrain-shading.ts";
import type { Work } from "./work-queue.ts";

/** A run of contour levels, from the first up to but not including the last. */
export interface LevelRange {
    readonly from: number;
    readonly to: number;
}

const MINOR_WIDTH_PX = 0.6;
const MAJOR_WIDTH_PX = 1.1;
const MINOR_OPACITY = 0.5;
const MAJOR_OPACITY = 0.78;
const LOWLAND_OPACITY = 0.5;
const MAJOR_EVERY = 5;
/** Runs a pale contour over the lowland and dark ones along the plateau's rim. */
const FIRST_MAJOR = 1;
const HACHURE_WIDTH_PX = 0.65;
const HACHURE_OPACITY = 0.62;
/** Coordinates stroked between pauses: two thousand ticks. */
const STROKE_VALUES = 8000;
const STIPPLE_RADIUS_PX = 0.45;
const STIPPLE_OPACITY = 0.4;
const FULL_TURN = Math.PI * 2;

function tileCanvas(tile: PixelTile): ArtworkCanvas | null {
    const layer = createLayer({ ...tile, scale: 1 });
    layer?.putImageData(
        new ImageData(tile.pixels, tile.width, tile.height),
        0,
        0,
    );
    return layer?.canvas ?? null;
}

function traceLoops(
    context: ArtworkContext,
    loops: readonly ContourLoop[],
): void {
    context.beginPath();
    for (const loop of loops) {
        context.moveTo(loop[0] ?? 0, loop[1] ?? 0);
        for (let at = 2; at < loop.length; at += 2) {
            context.lineTo(loop[at] ?? 0, loop[at + 1] ?? 0);
        }
        context.closePath();
    }
}

function paintShade(context: ArtworkContext, plan: ReliefPlan): void {
    const { cols, origin, rows, step } = plan.grid;
    const shade = tileCanvas(plan.shade);
    if (shade !== null) {
        const corner = origin - step / 2;
        // Soft light deepens a band's own colour where plain black would grey it.
        context.globalCompositeOperation = "soft-light";
        context.drawImage(shade, corner, corner, cols * step, rows * step);
        context.globalCompositeOperation = "source-over";
    }
}

/** Lays grain on canvas pixels, so it stays as fine as the canvas allows. */
function paintGrain(context: ArtworkContext, plan: ReliefPlan): void {
    const grain = tileCanvas(plan.grain);
    const pattern = grain && context.createPattern(grain, "repeat");
    if (pattern) {
        context.save();
        context.resetTransform();
        context.fillStyle = pattern;
        context.fillRect(0, 0, context.canvas.width, context.canvas.height);
        context.restore();
    }
}

/** Paints flat colour bands with their light and grain. */
export function* paintBands(context: ArtworkContext, plan: ReliefPlan): Work {
    const [lowest, ...higher] = plan.palette.bands;
    context.fillStyle = lowest;
    context.fillRect(0, 0, plan.grid.width, plan.grid.height);
    for (const [index, colour] of higher.entries()) {
        context.fillStyle = colour;
        traceLoops(context, plan.bands[index] ?? []);
        context.fill();
        yield;
    }
    paintShade(context, plan);
    yield;
    paintGrain(context, plan);
}

function isMajor(level: number): boolean {
    return level % MAJOR_EVERY === FIRST_MAJOR;
}

function strokeLevels(
    context: ArtworkContext,
    plan: ReliefPlan,
    levels: readonly number[],
): void {
    for (const level of levels) {
        traceLoops(context, plan.contours[level] ?? []);
        context.stroke();
    }
}

function levelsIn(range: LevelRange): number[] {
    return Array.from(
        { length: Math.max(0, range.to - range.from) },
        (_, index) => range.from + index,
    );
}

/** Strokes pale major contours. */
function paintMajorContours(
    context: ArtworkContext,
    plan: ReliefPlan,
    range: LevelRange,
): void {
    context.lineJoin = "round";
    context.strokeStyle = plan.palette.highlight;
    context.lineWidth = MAJOR_WIDTH_PX;
    for (const level of levelsIn(range).filter(isMajor)) {
        context.globalAlpha =
            level === FIRST_MAJOR ? LOWLAND_OPACITY : MAJOR_OPACITY;
        strokeLevels(context, plan, [level]);
    }
}

/** Strokes dark minor contours and pale major ones. */
export function paintContours(
    context: ArtworkContext,
    plan: ReliefPlan,
    range: LevelRange,
): void {
    context.lineJoin = "round";
    context.strokeStyle = plan.palette.ink;
    context.lineWidth = MINOR_WIDTH_PX;
    context.globalAlpha = MINOR_OPACITY;
    const minor = levelsIn(range).filter((level) => !isMajor(level));
    strokeLevels(context, plan, minor);
    paintMajorContours(context, plan, range);
}

export function* paintHachures(
    context: ArtworkContext,
    plan: ArtworkPlan,
): Work {
    const { hachures } = plan;
    context.strokeStyle = plan.palette.ink;
    context.lineWidth = HACHURE_WIDTH_PX;
    context.globalAlpha = HACHURE_OPACITY;
    for (let start = 0; start < hachures.length; start += STROKE_VALUES) {
        const end = Math.min(hachures.length, start + STROKE_VALUES);
        context.beginPath();
        for (let at = start; at < end; at += 4) {
            context.moveTo(hachures[at] ?? 0, hachures[at + 1] ?? 0);
            context.lineTo(hachures[at + 2] ?? 0, hachures[at + 3] ?? 0);
        }
        context.stroke();
        yield;
    }
}

function paintDots(context: ArtworkContext, dots: Float32Array): void {
    context.beginPath();
    for (let at = 0; at < dots.length; at += 2) {
        const x = dots[at] ?? 0;
        const y = dots[at + 1] ?? 0;
        context.moveTo(x + STIPPLE_RADIUS_PX, y);
        context.arc(x, y, STIPPLE_RADIUS_PX, 0, FULL_TURN);
    }
    context.fill();
}

export function* paintStipple(
    context: ArtworkContext,
    plan: ArtworkPlan,
): Work {
    context.globalAlpha = STIPPLE_OPACITY;
    context.fillStyle = plan.palette.highlight;
    paintDots(context, plan.stipple.light);
    yield;
    context.fillStyle = plan.palette.ink;
    paintDots(context, plan.stipple.dark);
    yield;
}

/** Paints a finished artwork. */
export function* paintArtwork(
    context: ArtworkContext,
    plan: ArtworkPlan,
): Work {
    yield* paintBands(context, plan);
    yield* paintHachures(context, plan);
    for (let level = 0; level < plan.contours.length; level += 1) {
        paintContours(context, plan, { from: level, to: level + 1 });
        yield;
    }
    yield* paintStipple(context, plan);
}

/** Paints the parts of an artwork that read at the size of a cover. */
export function* paintThumbnail(
    context: ArtworkContext,
    plan: ReliefPlan,
): Work {
    yield* paintBands(context, plan);
    paintMajorContours(context, plan, { from: 0, to: plan.contours.length });
}

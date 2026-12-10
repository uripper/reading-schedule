/** Samples terrain over an artwork's area. */
import { elevationAt, TERRAIN_WIDTH } from "./terrain.ts";
import type { Terrain } from "./terrain.ts";
import { finishWork } from "./work-queue.ts";
import type { Work } from "./work-queue.ts";

/** The area an artwork covers and the distance between samples, in CSS pixels. */
export interface SampleArea {
    readonly width: number;
    readonly height: number;
    readonly step: number;
}

/** Row-major elevations; sample `(0, 0)` sits at `(origin, origin)`. */
export interface ElevationGrid extends SampleArea {
    readonly cols: number;
    readonly rows: number;
    readonly origin: number;
    readonly values: Float32Array;
}

/** An uphill direction, in elevation per artwork height. */
export interface Slope {
    readonly x: number;
    readonly y: number;
}

const MIN_STEP_PX = 2;
/** Samples down an artwork beyond which its contours look no smoother. */
const TERRAIN_ROWS = 320;
/** Samples kept beyond each edge, the outermost of which is the sunken rim. */
const MARGIN = 2;
/** A rim below all terrain closes every contour out of sight. */
const RIM_ELEVATION = -100;
/** The narrowest shape that still shows the whole composition. */
const WHOLE_TERRAIN_ASPECT = 0.95;

export function elevationIndex(
    grid: ElevationGrid,
    x: number,
    y: number,
): number {
    const col = Math.round((x - grid.origin) / grid.step);
    const row = Math.round((y - grid.origin) / grid.step);
    return (
        Math.min(grid.rows - 1, Math.max(0, row)) * grid.cols +
        Math.min(grid.cols - 1, Math.max(0, col))
    );
}

export function elevationValue(grid: ElevationGrid, index: number): number {
    return grid.values[index] ?? RIM_ELEVATION;
}

/** Returns the slope at a sample away from the rim. */
export function slopeAt(grid: ElevationGrid, index: number): Slope {
    const perHeight = grid.height / (2 * grid.step);
    return {
        x:
            (elevationValue(grid, index + 1) -
                elevationValue(grid, index - 1)) *
            perHeight,
        y:
            (elevationValue(grid, index + grid.cols) -
                elevationValue(grid, index - grid.cols)) *
            perHeight,
    };
}

function sinkRim(values: Float32Array, cols: number, rows: number): void {
    values.fill(RIM_ELEVATION, 0, cols);
    values.fill(RIM_ELEVATION, (rows - 1) * cols);
    for (let row = 0; row < rows; row += 1) {
        values[row * cols] = RIM_ELEVATION;
        values[row * cols + cols - 1] = RIM_ELEVATION;
    }
}

/** Returns a spacing that resolves the terrain, which grows with its artwork. */
export function sampleStep(height: number): number {
    return Math.max(MIN_STEP_PX, height / TERRAIN_ROWS);
}

/**
 * Stretches the terrain over the area so landscape shapes share a composition.
 * Upright shapes crop its quiet side instead of squeezing the mountains.
 */
export function* elevationWork(
    terrain: Terrain,
    area: SampleArea,
): Work<ElevationGrid> {
    const { height, step, width } = area;
    const cols = Math.ceil(width / step) + 1 + 2 * MARGIN;
    const rows = Math.ceil(height / step) + 1 + 2 * MARGIN;
    const origin = -MARGIN * step;
    const span =
        TERRAIN_WIDTH * Math.min(1, width / height / WHOLE_TERRAIN_ASPECT);
    const left = TERRAIN_WIDTH - span;
    const values = new Float32Array(cols * rows);
    for (let row = 1; row < rows - 1; row += 1) {
        const y = (origin + row * step) / height;
        for (let col = 1; col < cols - 1; col += 1) {
            const x = left + ((origin + col * step) / width) * span;
            values[row * cols + col] = elevationAt(terrain, x, y);
        }
        yield;
    }
    sinkRim(values, cols, rows);
    return { cols, height, origin, rows, step, values, width };
}

export function sampleElevation(
    terrain: Terrain,
    area: SampleArea,
): ElevationGrid {
    return finishWork(elevationWork(terrain, area));
}

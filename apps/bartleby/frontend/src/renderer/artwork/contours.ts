/** Traces closed contour lines through sampled terrain with marching squares. */
import { elevationValue } from "./elevation-grid.ts";
import type { ElevationGrid } from "./elevation-grid.ts";
import type { LevelSeries } from "./terrain.ts";
import { finishWork } from "./work-queue.ts";
import type { Work } from "./work-queue.ts";

/** A closed line as alternating x and y coordinates in CSS pixels. */
export type ContourLoop = Float32Array;

/** Edges of a cell, clockwise. */
type CellEdge = 0 | 1 | 2 | 3;
const TOP: CellEdge = 0;
const RIGHT: CellEdge = 1;
const BOTTOM: CellEdge = 2;
const LEFT: CellEdge = 3;

type Segment = readonly [from: CellEdge, to: CellEdge];

/**
 * Segments per combination of high corners (1 top left, 2 top right, 4 bottom
 * right, 8 bottom left). They keep high ground on one side, so a segment that
 * leaves a cell always meets one that enters its neighbour.
 */
const SEGMENTS: readonly (readonly Segment[])[] = [
    [],
    [[LEFT, TOP]],
    [[TOP, RIGHT]],
    [[LEFT, RIGHT]],
    [[RIGHT, BOTTOM]],
    [
        [LEFT, TOP],
        [RIGHT, BOTTOM],
    ],
    [[TOP, BOTTOM]],
    [[LEFT, BOTTOM]],
    [[BOTTOM, LEFT]],
    [[BOTTOM, TOP]],
    [
        [TOP, RIGHT],
        [BOTTOM, LEFT],
    ],
    [[BOTTOM, RIGHT]],
    [[RIGHT, LEFT]],
    [[RIGHT, TOP]],
    [[TOP, LEFT]],
    [],
];
/** Saddles whose centre is high join their high corners instead. */
const JOINED_SADDLES: Readonly<Record<number, readonly Segment[]>> = {
    10: [
        [TOP, LEFT],
        [BOTTOM, RIGHT],
    ],
    5: [
        [RIGHT, TOP],
        [LEFT, BOTTOM],
    ],
};
const NO_EDGE = -1;
const ROWS_PER_STEP = 16;

/** Lists, per level, the cells its contour passes through. */
function* cellsByLevel(
    grid: ElevationGrid,
    levels: LevelSeries,
): Work<number[][]> {
    const { cols, rows } = grid;
    const cells = Array.from({ length: levels.count }, (): number[] => []);
    for (let row = 0; row < rows - 1; row += 1) {
        for (let cell = row * cols; cell < (row + 1) * cols - 1; cell += 1) {
            const a = elevationValue(grid, cell);
            const b = elevationValue(grid, cell + 1);
            const c = elevationValue(grid, cell + cols + 1);
            const d = elevationValue(grid, cell + cols);
            const low = Math.ceil(
                (Math.min(a, b, c, d) - levels.base) / levels.interval,
            );
            const high = (Math.max(a, b, c, d) - levels.base) / levels.interval;
            for (let level = Math.max(0, low); level <= high; level += 1) {
                cells[level]?.push(cell);
            }
        }
        if (row % ROWS_PER_STEP === 0) {
            yield;
        }
    }
    return cells;
}

function cellSegments(
    grid: ElevationGrid,
    cell: number,
    level: number,
): readonly Segment[] {
    const a = elevationValue(grid, cell);
    const b = elevationValue(grid, cell + 1);
    const c = elevationValue(grid, cell + grid.cols + 1);
    const d = elevationValue(grid, cell + grid.cols);
    const corners =
        Number(a >= level) +
        2 * Number(b >= level) +
        4 * Number(c >= level) +
        8 * Number(d >= level);
    if ((a + b + c + d) / 4 >= level) {
        const joined = JOINED_SADDLES[corners];
        if (joined !== undefined) {
            return joined;
        }
    }
    return SEGMENTS[corners] ?? [];
}

/** Numbers grid edges so neighbouring cells agree: even across, odd down. */
function edgeId(cols: number, cell: number, edge: CellEdge): number {
    switch (edge) {
        case 0: {
            return 2 * cell;
        }
        case 1: {
            return 2 * (cell + 1) + 1;
        }
        case 2: {
            return 2 * (cell + cols);
        }
        case 3: {
            return 2 * cell + 1;
        }
    }
}

function pushCrossing(
    points: number[],
    grid: ElevationGrid,
    crossing: { readonly edge: number; readonly level: number },
): void {
    const sample = crossing.edge >> 1;
    const isDown = crossing.edge % 2 === 1;
    const from = elevationValue(grid, sample);
    const to = elevationValue(grid, sample + (isDown ? grid.cols : 1));
    const along = to === from ? 0 : (crossing.level - from) / (to - from);
    const col = (sample % grid.cols) + (isDown ? 0 : along);
    const row = Math.floor(sample / grid.cols) + (isDown ? along : 0);
    points.push(grid.origin + col * grid.step, grid.origin + row * grid.step);
}

/** Follows and consumes one chain of linked edges. */
function traceLoop(
    grid: ElevationGrid,
    nextEdge: Int32Array,
    start: { readonly edge: number; readonly level: number },
): ContourLoop {
    const points: number[] = [];
    let edge = start.edge;
    for (;;) {
        const following = nextEdge[edge] ?? NO_EDGE;
        if (following === NO_EDGE) {
            return Float32Array.from(points);
        }
        pushCrossing(points, grid, { edge, level: start.level });
        nextEdge[edge] = NO_EDGE;
        edge = following;
    }
}

function traceLevel(
    grid: ElevationGrid,
    nextEdge: Int32Array,
    contour: { readonly cells: readonly number[]; readonly level: number },
): ContourLoop[] {
    const { cells, level } = contour;
    const entries: number[] = [];
    for (const cell of cells) {
        for (const [from, to] of cellSegments(grid, cell, level)) {
            const entry = edgeId(grid.cols, cell, from);
            nextEdge[entry] = edgeId(grid.cols, cell, to);
            entries.push(entry);
        }
    }
    const loops: ContourLoop[] = [];
    for (const edge of entries) {
        if (nextEdge[edge] !== NO_EDGE) {
            const loop = traceLoop(grid, nextEdge, { edge, level });
            if (loop.length > 4) {
                loops.push(loop);
            }
        }
    }
    return loops;
}

/** Finds each level's loops, lowest level first. */
export function* contourWork(
    grid: ElevationGrid,
    levels: LevelSeries,
): Work<ContourLoop[][]> {
    const nextEdge = new Int32Array(2 * grid.cols * grid.rows).fill(NO_EDGE);
    const traced: ContourLoop[][] = [];
    for (const cells of yield* cellsByLevel(grid, levels)) {
        const level = levels.base + traced.length * levels.interval;
        traced.push(traceLevel(grid, nextEdge, { cells, level }));
        yield;
    }
    return traced;
}

export function traceLevels(
    grid: ElevationGrid,
    levels: LevelSeries,
): ContourLoop[][] {
    return finishWork(contourWork(grid, levels));
}

/** Places the engraved ticks and dots that give an artwork its relief. */
import { createRandom } from "./artwork-seed.ts";
import { elevationIndex, elevationValue, slopeAt } from "./elevation-grid.ts";
import type { ElevationGrid, SampleArea } from "./elevation-grid.ts";
import { BAND_LEVELS } from "./terrain.ts";
import { finishWork } from "./work-queue.ts";
import type { Work } from "./work-queue.ts";

/** Dot centres as alternating x and y coordinates in CSS pixels. */
export interface StippleMarks {
    readonly light: Float32Array;
    readonly dark: Float32Array;
}

const HACHURE_SPACING_PX = 4.4;
const HACHURE_MIN_LENGTH_PX = 1.8;
const HACHURE_EXTRA_LENGTH_PX = 2;
const HACHURE_BEND = 0.24;
const GENTLE_SLOPE = 5;
const STEEP_SLOPE = 13;
const MAX_HACHURE_CHANCE = 0.95;
const ROWS_PER_STEP = 4;
const STIPPLE_SPACING_PX = 11;
const STIPPLE_CHANCE = 0.42;
/** The summit's gentle rim carries ticks that the same slope lower down would not. */
const TABLELAND = BAND_LEVELS.base + BAND_LEVELS.interval * 5;
const TABLELAND_EMPHASIS = 11;
const LIGHT_GROUND = BAND_LEVELS.base + BAND_LEVELS.interval * 3;
const MARK_SALT = 0x9e_37_79_b9;
const STIPPLE_SALT = 0x51_7c_c1_b7;

interface Scatter {
    readonly area: SampleArea;
    readonly spacing: number;
    readonly seed: number;
    readonly visit: (x: number, y: number, chance: number) => void;
}

/** Visits jittered points over the area, each with its own draw of chance. */
function* scatter({ area, seed, spacing, visit }: Scatter): Work {
    const random = createRandom(seed);
    let row = 0;
    for (let top = 0; top < area.height; top += spacing) {
        for (let left = 0; left < area.width; left += spacing) {
            const chance = random();
            const x = left + random() * spacing;
            visit(x, top + random() * spacing, chance);
        }
        row += 1;
        if (row % ROWS_PER_STEP === 0) {
            yield;
        }
    }
}

function hachureChance(steepness: number, elevation: number): number {
    const emphasis = elevation > TABLELAND ? TABLELAND_EMPHASIS : 1;
    const steep =
        (steepness * emphasis - GENTLE_SLOPE) / (STEEP_SLOPE - GENTLE_SLOPE);
    return Math.min(1, Math.max(0, steep)) * MAX_HACHURE_CHANCE;
}

function pushHachure(
    marks: number[],
    grid: ElevationGrid,
    point: { readonly x: number; readonly y: number; readonly chance: number },
): void {
    const { chance, x, y } = point;
    const index = elevationIndex(grid, x, y);
    const slope = slopeAt(grid, index);
    const steepness = Math.hypot(slope.x, slope.y);
    const threshold = hachureChance(steepness, elevationValue(grid, index));
    if (chance >= threshold) {
        return;
    }
    const vigour = chance / threshold;
    const angle = Math.atan2(slope.y, slope.x) + (vigour - 0.5) * HACHURE_BEND;
    const reach =
        (HACHURE_MIN_LENGTH_PX + vigour * HACHURE_EXTRA_LENGTH_PX) / 2;
    const dx = Math.cos(angle) * reach;
    const dy = Math.sin(angle) * reach;
    marks.push(x - dx, y - dy, x + dx, y + dy);
}

/** Finds ticks along the gradient as runs of x1, y1, x2, y2. */
export function* hachureWork(
    grid: ElevationGrid,
    seed: number,
): Work<Float32Array> {
    const marks: number[] = [];
    yield* scatter({
        area: grid,
        seed: seed ^ MARK_SALT,
        spacing: HACHURE_SPACING_PX,
        visit: (x, y, chance) => {
            pushHachure(marks, grid, { chance, x, y });
        },
    });
    return Float32Array.from(marks);
}

/** Dots print light on dark ground and dark on light ground. */
export function* stippleWork(
    grid: ElevationGrid,
    seed: number,
): Work<StippleMarks> {
    const light: number[] = [];
    const dark: number[] = [];
    yield* scatter({
        area: grid,
        seed: seed ^ STIPPLE_SALT,
        spacing: STIPPLE_SPACING_PX,
        visit: (x, y, chance) => {
            if (chance < STIPPLE_CHANCE) {
                const ground = elevationValue(grid, elevationIndex(grid, x, y));
                (ground > LIGHT_GROUND ? dark : light).push(x, y);
            }
        },
    });
    return { dark: Float32Array.from(dark), light: Float32Array.from(light) };
}

export function hachureMarks(grid: ElevationGrid, seed: number): Float32Array {
    return finishWork(hachureWork(grid, seed));
}

export function stippleMarks(grid: ElevationGrid, seed: number): StippleMarks {
    return finishWork(stippleWork(grid, seed));
}

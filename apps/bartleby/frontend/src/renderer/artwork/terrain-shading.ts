/** Computes the light and paper texture laid over an artwork's colour bands. */
import { createRandom } from "./artwork-seed.ts";
import { slopeAt } from "./elevation-grid.ts";
import type { ElevationGrid } from "./elevation-grid.ts";
import type { Work } from "./work-queue.ts";

/** RGBA pixels, ready for an `ImageData`. */
export interface PixelTile {
    readonly width: number;
    readonly height: number;
    readonly pixels: Uint8ClampedArray<ArrayBuffer>;
}

const OPAQUE = 255;
const ROWS_PER_STEP = 8;
/** Light falls from the upper left, matching the cover's shadow. */
const LIGHT_X = 0.6;
const LIGHT_Y = 0.8;
const SHADE_STRENGTH = 0.036;
const STEEP_SHADE = 0.014;
const MAX_SHADOW = 0.28;
const MAX_GLOW = 0.25;
const GRAIN_SIZE_PX = 192;
const GRAIN_ALPHA = 0.075;
const GRAIN_SALT = 0xa5_a3_56_4d;

/** Writes a black or white pixel whose alpha carries the strength. */
function writeTone(
    pixels: Uint8ClampedArray,
    pixel: number,
    tone: number,
): void {
    const at = pixel * 4;
    const white = tone > 0 ? OPAQUE : 0;
    pixels[at] = white;
    pixels[at + 1] = white;
    pixels[at + 2] = white;
    pixels[at + 3] = Math.abs(tone) * OPAQUE;
}

/** Shades each terrain sample by its slope towards the light. */
export function* shadeWork(grid: ElevationGrid): Work<PixelTile> {
    const { cols, rows } = grid;
    const pixels = new Uint8ClampedArray(cols * rows * 4);
    for (let row = 2; row < rows - 2; row += 1) {
        for (let col = 2; col < cols - 2; col += 1) {
            const index = row * cols + col;
            const slope = slopeAt(grid, index);
            const facing = slope.x * LIGHT_X + slope.y * LIGHT_Y;
            const steepness = Math.hypot(slope.x, slope.y);
            const tone = facing * SHADE_STRENGTH - steepness * STEEP_SHADE;
            writeTone(
                pixels,
                index,
                Math.min(MAX_GLOW, Math.max(-MAX_SHADOW, tone)),
            );
        }
        if (row % ROWS_PER_STEP === 0) {
            yield;
        }
    }
    return { height: rows, pixels, width: cols };
}

/** Grows a tile of paper grain that repeats over the artwork. */
export function grainTile(seed: number): PixelTile {
    const random = createRandom(seed ^ GRAIN_SALT);
    const pixels = new Uint8ClampedArray(GRAIN_SIZE_PX * GRAIN_SIZE_PX * 4);
    for (let pixel = 0; pixel < GRAIN_SIZE_PX * GRAIN_SIZE_PX; pixel += 1) {
        writeTone(pixels, pixel, (random() - random()) * GRAIN_ALPHA);
    }
    return { height: GRAIN_SIZE_PX, pixels, width: GRAIN_SIZE_PX };
}

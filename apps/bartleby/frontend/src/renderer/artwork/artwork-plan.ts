/** Works out everything an artwork draws before any canvas is touched. */
import { fallbackColor, paletteForColor } from "./artwork-cover-palette.ts";
import { BOTANICAL } from "./artwork-palettes.ts";
import type { ArtworkPalette } from "./artwork-palettes.ts";
import { artworkSeed, hashText } from "./artwork-seed.ts";
import type { ArtworkIdentity } from "./artwork-seed.ts";
import { contourWork } from "./contours.ts";
import type { ContourLoop } from "./contours.ts";
import { elevationWork } from "./elevation-grid.ts";
import type { ElevationGrid, SampleArea } from "./elevation-grid.ts";
import { hachureWork, stippleWork } from "./relief-marks.ts";
import type { StippleMarks } from "./relief-marks.ts";
import { grainTile, shadeWork } from "./terrain-shading.ts";
import type { PixelTile } from "./terrain-shading.ts";
import { BAND_LEVELS, CONTOUR_LEVELS, createTerrain } from "./terrain.ts";
import { finishWork } from "./work-queue.ts";
import type { Work } from "./work-queue.ts";

/** The colour, light, and contours shared by artwork of every size. */
export interface ReliefPlan {
    readonly seed: number;
    readonly grid: ElevationGrid;
    readonly palette: ArtworkPalette;
    /** Ground above each band edge, lowest first. */
    readonly bands: readonly (readonly ContourLoop[])[];
    readonly contours: readonly (readonly ContourLoop[])[];
    readonly shade: PixelTile;
    readonly grain: PixelTile;
}

/** A full artwork, with engraving that only reads at stage size. */
export interface ArtworkPlan extends ReliefPlan {
    readonly hachures: Float32Array;
    readonly stipple: StippleMarks;
}

const BOOKLESS_SEED = hashText("bartleby");

export function* reliefWork(
    identity: ArtworkIdentity | null,
    area: SampleArea,
): Work<ReliefPlan> {
    const seed = identity === null ? BOOKLESS_SEED : artworkSeed(identity);
    const grid = yield* elevationWork(createTerrain(seed), area);
    const bands = yield* contourWork(grid, BAND_LEVELS);
    const contours = yield* contourWork(grid, CONTOUR_LEVELS);
    const shade = yield* shadeWork(grid);
    return {
        bands,
        contours,
        grain: grainTile(seed),
        grid,
        palette:
            identity === null
                ? BOTANICAL
                : paletteForColor(fallbackColor(identity)),
        seed,
        shade,
    };
}

export function planRelief(
    identity: ArtworkIdentity | null,
    area: SampleArea,
): ReliefPlan {
    return finishWork(reliefWork(identity, area));
}

export function* artworkWork(
    identity: ArtworkIdentity | null,
    area: SampleArea,
): Work<ArtworkPlan> {
    const relief = yield* reliefWork(identity, area);
    const hachures = yield* hachureWork(relief.grid, relief.seed);
    const stipple = yield* stippleWork(relief.grid, relief.seed);
    return { ...relief, hachures, stipple };
}

function loopBytes(levels: readonly (readonly ContourLoop[])[]): number {
    let bytes = 0;
    for (const loop of levels.flat()) {
        bytes += loop.byteLength;
    }
    return bytes;
}

/** Measures the memory a plan holds. */
export function planBytes(plan: ArtworkPlan): number {
    return (
        loopBytes(plan.bands) +
        loopBytes(plan.contours) +
        plan.grid.values.byteLength +
        plan.shade.pixels.byteLength +
        plan.grain.pixels.byteLength +
        plan.hachures.byteLength +
        plan.stipple.light.byteLength +
        plan.stipple.dark.byteLength
    );
}

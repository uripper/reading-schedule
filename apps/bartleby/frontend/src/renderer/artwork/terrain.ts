/** Defines the elevation of a book's imaginary landscape. */
import { createRandom } from "./artwork-seed.ts";
import type { Random } from "./artwork-seed.ts";

/** A run of evenly spaced elevations. */
export interface LevelSeries {
    readonly base: number;
    readonly interval: number;
    readonly count: number;
}

interface Peak {
    readonly x: number;
    readonly y: number;
    readonly radiusX: number;
    readonly radiusY: number;
    readonly height: number;
}

type Phases = readonly [
    number,
    number,
    number,
    number,
    number,
    number,
    number,
    number,
];

export interface Terrain {
    readonly peaks: readonly Peak[];
    readonly phases: Phases;
    /** How strongly the waves bend the ground away from the quiet side. */
    readonly ruggedness: number;
}

/** Contour elevations. */
export const CONTOUR_LEVELS: LevelSeries = {
    base: 0.026,
    count: 37,
    interval: 0.052,
};
/** Elevations where one colour band gives way to the next. */
export const BAND_LEVELS: LevelSeries = {
    base: 0.275,
    count: 6,
    interval: 0.275,
};

/** Terrain spans `0..TERRAIN_WIDTH` across and `0..1` down. */
export const TERRAIN_WIDTH = 1.2;

const SUMMIT: Peak = {
    height: 1.6,
    radiusX: 0.38,
    radiusY: 0.36,
    x: 0.94,
    y: 0.22,
};
/** Squared radii beyond which a peak no longer lifts the ground. */
const PEAK_REACH = 9;
const RANDOM_PEAKS = 7;
const LOWLAND = 0.08;
/** The mid-height shelf that carries the land down to the lower right. */
const SHELF_HEIGHT = 0.52;
const SHELF_EDGE = 0.5;
const SHELF_TOP = 0.86;
/** A cliff climbs to here, so its topmost contours pair up along the rim. */
const PLATEAU = 1.7;
const PLATEAU_RELIEF = 0.08;
const PLATEAU_SWELL = 0.075;
const PLATEAU_FOOT = 1.64;
/** Ground climbs in steps this tall, alternating cliffs with broad shelves. */
const TERRACE_HEIGHT = 0.46;
const TERRACE_SHARPNESS = 0.62;
const BASIN_DEPTH = 0.12;
const QUIET_RELIEF = 0.13;
const QUIET_EDGE = 0.4;
const RUGGED_EDGE = 0.82;

function between(random: Random, low: number, high: number): number {
    return low + random() * (high - low);
}

/** Hills rise on the summit's side of the map; every third is a basin below it. */
function randomPeak(random: Random, index: number): Peak {
    const isBasin = index % 3 === 2;
    return {
        height: isBasin
            ? between(random, -0.9, -0.4)
            : between(random, 0.25, 0.7),
        radiusX: between(random, 0.06, 0.2),
        radiusY: between(random, 0.06, 0.2),
        x: between(random, isBasin ? 0.65 : 0.52, 1.24),
        y: between(random, isBasin ? 0.62 : 0, 1.05),
    };
}

function randomPhases(random: Random): Phases {
    const phase = (): number => random() * Math.PI * 2;
    return [
        phase(),
        phase(),
        phase(),
        phase(),
        phase(),
        phase(),
        phase(),
        phase(),
    ];
}

export function createTerrain(seed: number): Terrain {
    const random = createRandom(seed);
    const phases = randomPhases(random);
    const hills = Array.from({ length: RANDOM_PEAKS }, (_, index) =>
        randomPeak(random, index),
    );
    return { peaks: [SUMMIT, ...hills], phases, ruggedness: 0.29 };
}

function peakHeight(peak: Peak, x: number, y: number): number {
    const dx = (x - peak.x) / peak.radiusX;
    if (dx * dx > PEAK_REACH) {
        return 0;
    }
    const dy = (y - peak.y) / peak.radiusY;
    const distance = dx * dx + dy * dy;
    return distance > PEAK_REACH ? 0 : peak.height * Math.exp(-distance);
}

function easeBetween(low: number, high: number, value: number): number {
    const t = Math.min(1, Math.max(0, (value - low) / (high - low)));
    return t * t * (3 - 2 * t);
}

/** Flattens the highest ground into tableland and the lowest into basin floors. */
function leveled(elevation: number): number {
    if (elevation > PLATEAU) {
        const excess = (elevation - PLATEAU) / PLATEAU_RELIEF;
        return PLATEAU + PLATEAU_RELIEF * Math.tanh(excess);
    }
    return elevation < 0
        ? BASIN_DEPTH * Math.tanh(elevation / BASIN_DEPTH)
        : elevation;
}

/** Steps the ground; `drift` moves the steps so no two flanks match. */
function terraced(elevation: number, drift: number): number {
    const turn = (Math.PI * 2) / TERRACE_HEIGHT;
    return (
        elevation +
        (TERRACE_SHARPNESS / turn) * Math.sin(turn * elevation + drift)
    );
}

/** Long one-sided dunes over the tableland, gentle to climb and steep to leave. */
function dunes(x: number, y: number, phase: number): number {
    const along = 6 * x + 9 * y + phase + 1.9 * Math.sin(5 * x - 7 * y + phase);
    const swell = 0.6 + 0.4 * Math.sin(7 * x - 4 * y + 2 * phase);
    return swell * (Math.sin(along) + 0.4 * Math.sin(2 * along));
}

interface WarpedPosition {
    readonly broadX: number;
    readonly broadY: number;
    readonly warpedX: number;
    readonly warpedY: number;
}

/** Bends a position so the ground over it breaks into inlets and headlands. */
function warped(phases: Phases, x: number, y: number): WarpedPosition {
    const [p0, p1, p2, p3, p4, p5] = phases;
    // Each octave bends the last; where they fold, contours crowd into cliffs.
    const broadX = x + 0.078 * Math.sin(5.3 * y + 2.1 * x + p0);
    const broadY = y + 0.078 * Math.sin(4.9 * x - 2.3 * y + p2);
    const kinkedX =
        broadX + 0.046 * Math.sin(13.7 * broadY - 6.3 * broadX + p1);
    const kinkedY =
        broadY + 0.046 * Math.sin(12.9 * broadX + 6.7 * broadY + p3);
    const warpedX =
        kinkedX + 0.022 * Math.sin(31.3 * kinkedY + 12.1 * kinkedX + p5);
    const warpedY =
        kinkedY + 0.022 * Math.sin(29.9 * kinkedX - 13.7 * kinkedY + p4);
    return { broadX, broadY, warpedX, warpedY };
}

/** Returns the elevation at a terrain position, at most the top contour's. */
export function elevationAt(terrain: Terrain, x: number, y: number): number {
    const [, , , , p4, p5, p6, p7] = terrain.phases;
    const { broadX, broadY, warpedX, warpedY } = warped(terrain.phases, x, y);
    const waves =
        0.5 * Math.sin(7.9 * warpedX + p4) * Math.sin(8.9 * warpedY + p5) +
        0.3 * Math.sin(13.1 * warpedX - 9.4 * warpedY + p6) +
        0.2 * Math.sin(21.3 * warpedX + 23.7 * warpedY + p7);
    const rugged = easeBetween(QUIET_EDGE, RUGGED_EDGE, x);
    let elevation =
        LOWLAND + waves * (QUIET_RELIEF + terrain.ruggedness * rugged);
    if (terrain.peaks.length === 0) {
        return leveled(elevation);
    }
    elevation += SHELF_HEIGHT * easeBetween(SHELF_EDGE, SHELF_TOP, warpedX);
    for (const peak of terrain.peaks) {
        elevation += peakHeight(peak, warpedX, warpedY);
    }
    const ground = leveled(terraced(elevation, 3 * broadX + 4 * broadY + p6));
    if (ground <= PLATEAU_FOOT) {
        return ground;
    }
    const tableland = easeBetween(
        PLATEAU_FOOT,
        PLATEAU + PLATEAU_RELIEF,
        ground,
    );
    return ground + PLATEAU_SWELL * tableland * dunes(broadX, broadY, p7);
}

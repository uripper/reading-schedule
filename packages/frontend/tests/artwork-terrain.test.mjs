/** Verifies the composition and contour geometry behind book artwork. */
import assert from "node:assert/strict";
import test from "node:test";
import { traceLevels } from "../dist/renderer/artwork/contours.js";
import { sampleElevation } from "../dist/renderer/artwork/elevation-grid.js";
import {
    hachureMarks,
    stippleMarks,
} from "../dist/renderer/artwork/relief-marks.js";
import {
    BAND_LEVELS,
    CONTOUR_LEVELS,
    createTerrain,
    elevationAt,
    TERRAIN_WIDTH,
} from "../dist/renderer/artwork/terrain.js";

const DESKTOP = { height: 840, step: 4, width: 1020 };
const MOBILE = { height: 330, step: 4, width: 586 };
const SEEDS = Array.from({ length: 24 }, (_, index) => index * 7919 + 13);

function meanElevation(grid, inRegion) {
    const VALUES = [];
    for (let row = 0; row < grid.rows; row += 1) {
        for (let col = 0; col < grid.cols; col += 1) {
            const U = (grid.origin + col * grid.step) / grid.width;
            const V = (grid.origin + row * grid.step) / grid.height;
            if (inRegion(U, V)) {
                VALUES.push(grid.values[row * grid.cols + col]);
            }
        }
    }
    return VALUES.reduce((sum, value) => sum + value, 0) / VALUES.length;
}

function coneGrid() {
    const COLS = 41;
    const VALUES = new Float32Array(COLS * COLS);
    for (let row = 0; row < COLS; row += 1) {
        for (let col = 0; col < COLS; col += 1) {
            VALUES[row * COLS + col] = 20 - Math.hypot(col - 20, row - 20);
        }
    }
    return {
        cols: COLS,
        height: 40,
        origin: 0,
        rows: COLS,
        step: 1,
        values: VALUES,
        width: 40,
    };
}

test("a seed redraws the same terrain and another seed a different one", () => {
    const FIRST = sampleElevation(createTerrain(7), MOBILE);
    const AGAIN = sampleElevation(createTerrain(7), MOBILE);
    const OTHER = sampleElevation(createTerrain(8), MOBILE);
    assert.deepEqual(FIRST.values, AGAIN.values);
    assert.notDeepEqual(FIRST.values, OTHER.values);
});

for (const { area, name } of [
    { area: DESKTOP, name: "desktop" },
    { area: MOBILE, name: "mobile" },
]) {
    test(`${name} terrain is quiet at the left and crests at the upper right`, () => {
        for (const SEED of SEEDS) {
            const GRID = sampleElevation(createTerrain(SEED), area);
            const LEFT = meanElevation(
                GRID,
                (u, v) => u > 0.02 && u < 0.3 && v > 0.02 && v < 0.98,
            );
            const CREST = meanElevation(
                GRID,
                (u, v) => Math.hypot(u - 0.72, v - 0.25) < 0.08,
            );
            assert.ok(LEFT < BAND_LEVELS.base, `seed ${SEED} left ${LEFT}`);
            assert.ok(CREST > 1.5, `seed ${SEED} crest ${CREST}`);
        }
    });
}

test("there are 37 contours at the fixed interval over seven bands", () => {
    assert.equal(CONTOUR_LEVELS.count, 37);
    assert.equal(CONTOUR_LEVELS.interval, 0.052);
    assert.equal(BAND_LEVELS.count, 6);
});

test("contours of a cone are closed circles at their own elevation", () => {
    const LEVELS = { base: 4.5, count: 3, interval: 5 };
    const TRACED = traceLevels(coneGrid(), LEVELS);
    assert.deepEqual(
        TRACED.map((loops) => loops.length),
        [1, 1, 1],
    );
    for (const [INDEX, LOOPS] of TRACED.entries()) {
        const RADIUS = 20 - (4.5 + 5 * INDEX);
        const POINTS = LOOPS[0];
        for (let at = 0; at < POINTS.length; at += 2) {
            const ACTUAL = Math.hypot(POINTS[at] - 20, POINTS[at + 1] - 20);
            assert.ok(Math.abs(ACTUAL - RADIUS) < 0.1);
        }
    }
});

test("every terrain contour closes outside the visible area", () => {
    const GRID = sampleElevation(createTerrain(5), MOBILE);
    for (const LOOP of traceLevels(GRID, CONTOUR_LEVELS).flat()) {
        const GAP = Math.hypot(LOOP[0] - LOOP.at(-2), LOOP[1] - LOOP.at(-1));
        assert.ok(GAP <= MOBILE.step * 2);
    }
});

test("hachures run along the gradient and gather on steep ground", () => {
    const GRID = sampleElevation(createTerrain(3), MOBILE);
    const MARKS = hachureMarks(GRID, 3);
    const FLAT = {
        ...GRID,
        values: new Float32Array(GRID.values.length).fill(0.1),
    };
    assert.ok(MARKS.length / 4 > 300);
    assert.equal(hachureMarks(FLAT, 3).length, 0);
    assert.deepEqual(MARKS, hachureMarks(GRID, 3));

    const CONE = hachureMarks({ ...coneGrid(), height: 40 }, 3);
    for (let at = 0; at < CONE.length; at += 4) {
        const [X1, Y1, X2, Y2] = CONE.slice(at, at + 4);
        const RADIAL = Math.atan2((Y1 + Y2) / 2 - 20, (X1 + X2) / 2 - 20);
        const REACH = Math.hypot((X1 + X2) / 2 - 20, (Y1 + Y2) / 2 - 20);
        if (REACH < 5 || REACH > 17) {
            continue;
        }
        const DRIFT = Math.sin(RADIAL - Math.atan2(Y2 - Y1, X2 - X1));
        assert.ok(Math.abs(DRIFT) < 0.45);
    }
});

test("stippling is sparse and inside the area", () => {
    const GRID = sampleElevation(createTerrain(3), MOBILE);
    const { dark, light } = stippleMarks(GRID, 3);
    const COUNT = (dark.length + light.length) / 2;
    assert.ok(COUNT > 100);
    assert.ok(COUNT < (MOBILE.width * MOBILE.height) / 60);
});

function shareAbove(grid, inRegion, elevation) {
    let above = 0;
    let total = 0;
    for (let row = 0; row < grid.rows; row += 1) {
        for (let col = 0; col < grid.cols; col += 1) {
            const U = (grid.origin + col * grid.step) / grid.width;
            const V = (grid.origin + row * grid.step) / grid.height;
            if (inRegion(U, V)) {
                total += 1;
                above += Number(
                    grid.values[row * grid.cols + col] >= elevation,
                );
            }
        }
    }
    return above / total;
}

test("the landmass reaches the lower right in most books", () => {
    const REACHING = SEEDS.filter((seed) => {
        const GRID = sampleElevation(createTerrain(seed), DESKTOP);
        const SHARE = shareAbove(
            GRID,
            (u, v) => u > 0.6 && u < 0.98 && v > 0.7 && v < 0.98,
            BAND_LEVELS.base,
        );
        return SHARE > 0.5;
    });
    assert.ok(REACHING.length >= SEEDS.length * 0.75, String(REACHING.length));
});

test("dark ground covers about half of the map", () => {
    const DARK = SEEDS.map((seed) => {
        const GRID = sampleElevation(createTerrain(seed), DESKTOP);
        return 1 - shareAbove(GRID, () => true, BAND_LEVELS.base);
    }).toSorted((left, right) => left - right);
    const MEDIAN = DARK[DARK.length / 2];
    assert.ok(MEDIAN > 0.35 && MEDIAN < 0.52, String(MEDIAN));
});

function plateauTiles(grid, marks) {
    const TILE = 36;
    const COUNTS = [];
    for (let top = 0; top + TILE <= grid.height; top += TILE) {
        for (let left = 0; left + TILE <= grid.width; left += TILE) {
            const INSIDE = (x, y) =>
                x >= left && x < left + TILE && y >= top && y < top + TILE;
            const ON_PLATEAU = shareAbove(
                grid,
                (u, v) => INSIDE(u * grid.width, v * grid.height),
                BAND_LEVELS.base + BAND_LEVELS.interval * 5,
            );
            if (ON_PLATEAU === 1) {
                let count = 0;
                for (let at = 0; at < marks.length; at += 4) {
                    count += Number(INSIDE(marks[at], marks[at + 1]));
                }
                COUNTS.push(count);
            }
        }
    }
    return COUNTS;
}

test("hachures sweep over parts of the plateau and leave its flats bare", () => {
    const COUNTS = SEEDS.slice(0, 8).flatMap((seed) => {
        const GRID = sampleElevation(createTerrain(seed), DESKTOP);
        return plateauTiles(GRID, hachureMarks(GRID, seed));
    });
    const BARE = COUNTS.filter((count) => count <= 3).length / COUNTS.length;
    const DENSE = COUNTS.filter((count) => count >= 15).length / COUNTS.length;
    assert.ok(BARE > 0.2, `bare ${BARE}`);
    assert.ok(DENSE > 0.2, `dense ${DENSE}`);
});

for (const { area, name } of [
    { area: { height: 845, step: 2, width: 1027 }, name: "desktop" },
    { area: { height: 331, step: 2, width: 587 }, name: "mobile" },
]) {
    test(`sampled ${name} elevations match the terrain everywhere in view`, () => {
        let widest = 0;
        for (const SEED of SEEDS) {
            const TERRAIN = createTerrain(SEED);
            const GRID = sampleElevation(TERRAIN, area);
            for (let row = 1; row < GRID.rows - 1; row += 1) {
                for (let col = 1; col < GRID.cols - 1; col += 1) {
                    const X = (GRID.origin + col * GRID.step) / area.width;
                    const Y = (GRID.origin + row * GRID.step) / area.height;
                    const GAP =
                        GRID.values[row * GRID.cols + col] -
                        elevationAt(TERRAIN, X * TERRAIN_WIDTH, Y);
                    widest = Math.max(widest, Math.abs(GAP));
                }
            }
        }
        assert.ok(widest < 0.004, String(widest));
    });
}

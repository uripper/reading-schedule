/** Verifies that drawing stays in short slices and bounded amounts of work. */
import assert from "node:assert/strict";
import test from "node:test";
import { artworkPixelFrame } from "../dist/renderer/artwork/artwork-frame.js";
import {
    artworkWork,
    planBytes,
} from "../dist/renderer/artwork/artwork-plan.js";
import {
    elevationWork,
    sampleStep,
} from "../dist/renderer/artwork/elevation-grid.js";
import { hachureMarks } from "../dist/renderer/artwork/relief-marks.js";
import { createTerrain } from "../dist/renderer/artwork/terrain.js";
import { finishWork, WorkQueue } from "../dist/renderer/artwork/work-queue.js";

const ULYSSES = { author: "James Joyce", pagesTotal: 730, title: "Ulysses" };
const AREAS = [
    [2000, 1700],
    [1026, 844],
    [586, 330],
].map(([width, height]) => ({ height, step: sampleStep(height), width }));

/** A queue whose clock moves one millisecond with every step of work. */
function queueHarness(sliceMs = 5) {
    const STATE = { deferred: [], log: [], nowMs: 0 };
    STATE.queue = new WorkQueue({
        defer: (callback) => STATE.deferred.push(callback),
        now: () => STATE.nowMs,
        sliceMs,
    });
    STATE.work = function* work(name, steps) {
        for (let step = 0; step < steps; step += 1) {
            STATE.nowMs += 1;
            STATE.log.push(name);
            yield;
        }
    };
    STATE.slice = () => {
        const BEFORE = STATE.log.length;
        STATE.deferred.shift()?.();
        return STATE.log.slice(BEFORE).join("");
    };
    return STATE;
}

test("no work runs before the thread is given up, and slices stay short", () => {
    const HARNESS = queueHarness();
    HARNESS.queue.add("a", "urgent", HARNESS.work("a", 12));
    assert.equal(HARNESS.log.length, 0);
    assert.equal(HARNESS.slice(), "aaaaa");
    assert.equal(HARNESS.slice(), "aaaaa");
    assert.equal(HARNESS.slice(), "aa");
    assert.equal(HARNESS.deferred.length, 0);
});

test("urgent work overtakes idle work already under way", () => {
    const HARNESS = queueHarness();
    HARNESS.queue.add("idle", "idle", HARNESS.work("i", 7));
    assert.equal(HARNESS.slice(), "iiiii");
    HARNESS.queue.add("urgent", "urgent", HARNESS.work("u", 3));
    assert.equal(HARNESS.slice(), "uuuii");
});

test("newer work under a key replaces the stale work", () => {
    const HARNESS = queueHarness();
    for (const NAME of ["a", "b", "c"]) {
        HARNESS.queue.add("stage", "urgent", HARNESS.work(NAME, 2));
    }
    assert.equal(HARNESS.slice(), "cc");
    assert.equal(HARNESS.deferred.length, 0);
});

test("idle work waits for animations to end", () => {
    const HARNESS = queueHarness();
    HARNESS.queue.hold("stage");
    HARNESS.queue.add("idle", "idle", HARNESS.work("i", 1));
    assert.equal(HARNESS.deferred.length, 0);
    HARNESS.queue.release("stage");
    assert.equal(HARNESS.slice(), "i");
});

for (const AREA of AREAS) {
    test(`${AREA.width}x${AREA.height} terrain is computed in small bounded steps`, () => {
        let evaluations = 0;
        const TERRAIN = createTerrain(7);
        const COUNTED = {
            get peaks() {
                evaluations += 1;
                return TERRAIN.peaks;
            },
            phases: TERRAIN.phases,
            ruggedness: TERRAIN.ruggedness,
        };
        const WORK = elevationWork(COUNTED, AREA);
        let before = 0;
        let largest = 0;
        for (let step = WORK.next(); !step.done; step = WORK.next()) {
            largest = Math.max(largest, evaluations - before);
            before = evaluations;
        }
        // Each sample reads the peaks twice.
        assert.ok(evaluations / 2 < 140_000, String(evaluations / 2));
        assert.ok(largest / 2 < 500, String(largest / 2));
    });
}

test("planning pauses often and keeps little memory at any size", () => {
    for (const AREA of AREAS) {
        const WORK = artworkWork(ULYSSES, AREA);
        let pauses = 0;
        let step = WORK.next();
        for (; !step.done; step = WORK.next()) {
            pauses += 1;
        }
        assert.ok(pauses > 250, String(pauses));
        assert.ok(planBytes(step.value) < 4 * 1024 * 1024);
        assert.ok(hachureMarks(step.value.grid, 1) instanceof Float32Array);
    }
});

test("stages of any size stay within a pixel budget, sharp while they can", () => {
    globalThis.devicePixelRatio = 1;
    const SCALES = [
        [300, 200],
        [1026, 844],
        [2000, 1700],
        [3800, 2100],
    ].map(([clientWidth, clientHeight]) => {
        const FRAME = artworkPixelFrame({ clientHeight, clientWidth });
        assert.ok(FRAME.width * FRAME.height <= 3_702_000);
        return FRAME.scale;
    });
    assert.equal(SCALES[0], 2);
    assert.ok(SCALES[1] > 1.6);
    assert.equal(SCALES[2], 1);
    assert.ok(SCALES[3] < 1);
    delete globalThis.devicePixelRatio;
});

test("finishing work at once returns its result", () => {
    assert.equal(
        finishWork(
            (function* work() {
                yield;
                return 4;
            })(),
        ),
        4,
    );
});

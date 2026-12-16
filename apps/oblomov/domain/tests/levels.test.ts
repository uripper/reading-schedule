import { describe, expect, it } from "vite-plus/test";
import {
    isMixed,
    levelKind,
    removeLevel,
    setKind,
    settleKind,
    setLevelKind,
    tapLevel,
} from "../src/levels.ts";
import { isDone, levelReached, nextTarget } from "../src/progress.ts";
import { makeHabit } from "./fixtures.ts";

/** Look at a problem (check) → Solve it (check) → Solve 5 (count of 5). */
const math = makeHabit({
    kind: "count",
    unit: "problems",
    levels: [
        { label: "Look at a math problem", target: 1, check: true },
        { label: "Solve it", target: 1, check: true },
        { label: "", target: 5 },
    ],
});

describe("levelKind / isMixed", () => {
    it("every level of a check habit is a check", () => {
        const h = makeHabit({
            levels: [
                { label: "a", target: 1 },
                { label: "b", target: 1 },
            ],
        });
        expect([levelKind(h, 0), levelKind(h, 1)]).toEqual(["check", "check"]);
        expect(isMixed(h)).toBe(false);
    });

    it("a measured habit's levels can be checks", () => {
        expect([0, 1, 2].map((i) => levelKind(math, i))).toEqual([
            "check",
            "check",
            "count",
        ]);
        expect(isMixed(math)).toBe(true);
    });

    it("limits never mix", () => {
        const h = makeHabit({
            kind: "limit",
            levels: [{ label: "", target: 2, check: true }],
        });
        expect(levelKind(h, 0)).toBe("limit");
        expect(isMixed(h)).toBe(false);
    });
});

describe("levelReached on mixed habits", () => {
    it("ticked levels count up to the ticked one", () => {
        expect(levelReached(math, undefined)).toBe(-1);
        expect(levelReached(math, { value: 0, level: 0 })).toBe(0);
        expect(levelReached(math, { value: 0, level: 1 })).toBe(1);
    });

    it("a measured level counts on its own and implies the ones before", () => {
        expect(levelReached(math, { value: 4, level: 0 })).toBe(0);
        expect(levelReached(math, { value: 5 })).toBe(2);
        expect(isDone(math, { value: 5 })).toBe(true);
    });

    it("an amount below the first measured target doesn't make the day done", () => {
        expect(levelReached(math, { value: 3 })).toBe(-1);
    });

    it("nextTarget is the next measured level", () => {
        expect(nextTarget(math, undefined)).toBe(5);
        expect(nextTarget(math, { value: 5 })).toBe(5);
    });
});

describe("setLevelKind", () => {
    const plain = makeHabit({
        levels: [
            { label: "Look", target: 1 },
            { label: "Solve it", target: 1 },
        ],
    });

    it("turning a stretch of a check habit into a count makes the rest checks", () => {
        const h = setLevelKind(plain, 1, "count");
        expect(h.kind).toBe("count");
        expect(h.levels.map((l) => Boolean(l.check))).toEqual([true, false]);
        expect(h.levels[1]?.target).toBeGreaterThanOrEqual(1);
    });

    it("all measured levels share one measure", () => {
        const h = setLevelKind(setLevelKind(math, 1, "timer"), 2, "timer");
        expect(h.kind).toBe("timer");
        expect([0, 1, 2].map((i) => levelKind(h, i))).toEqual([
            "check",
            "timer",
            "timer",
        ]);
    });

    it("turning the last measured level back into a check makes a plain check habit", () => {
        const h = setLevelKind(math, 2, "check");
        expect(h.kind).toBe("check");
        expect(h.levels.every((l) => l.check === undefined)).toBe(true);
    });
});

describe("setKind (whole habit)", () => {
    it("makes every level the same type", () => {
        const h = setKind(math, "timer");
        expect([0, 1, 2].map((i) => levelKind(h, i))).toEqual([
            "timer",
            "timer",
            "timer",
        ]);
        expect(
            h.levels.every((l) => l.check === undefined && l.target >= 1),
        ).toBe(true);
        expect(setKind(math, "check").levels.every((l) => l.target === 1)).toBe(
            true,
        );
    });
});

describe("tapLevel", () => {
    it("tapping a stretch picks it; tapping the highest one steps back", () => {
        expect(tapLevel(0, 2)).toBe(2);
        expect(tapLevel(2, 1)).toBe(1);
        expect(tapLevel(2, 2)).toBe(1);
        expect(tapLevel(0, 0)).toBe(0);
    });
});

describe("settleKind", () => {
    it("turns a counted habit whose levels are all ticked into a check habit", () => {
        const stuck = { ...math, levels: math.levels.slice(0, 2) };
        expect(settleKind(stuck).kind).toBe("check");
    });

    it("leaves a habit with a measured level alone", () => {
        expect(settleKind(math)).toBe(math);
    });
});

describe("removeLevel", () => {
    it("removing the only measured stretch makes a plain check habit", () => {
        const h = removeLevel(math, 2);
        expect(h.kind).toBe("check");
        expect(h.levels.map((l) => l.label)).toEqual([
            "Look at a math problem",
            "Solve it",
        ]);
        expect(h.levels.every((l) => l.check === undefined)).toBe(true);
    });

    it("otherwise just drops the level", () => {
        expect(removeLevel(math, 1).levels).toHaveLength(2);
        expect(removeLevel(math, 1).kind).toBe("count");
    });
});

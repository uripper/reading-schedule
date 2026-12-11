import { describe, expect, it } from "vite-plus/test";
import {
    isDone,
    levelReached,
    nextLevel,
    shownLevels,
} from "../src/progress.ts";
import { makeHabit } from "./fixtures.ts";

describe("levelReached", () => {
    it("check: not done without an entry, else the chosen level", () => {
        const h = makeHabit({
            levels: [
                { label: "1 push-up", target: 1 },
                { label: "10 push-ups", target: 1 },
            ],
        });
        expect(levelReached(h, undefined)).toBe(-1);
        expect(levelReached(h, { value: 1 })).toBe(0);
        expect(levelReached(h, { value: 1, level: 1 })).toBe(1);
    });

    it("count: highest target met", () => {
        const h = makeHabit({
            kind: "count",
            levels: [
                { label: "", target: 2 },
                { label: "", target: 8 },
            ],
        });
        expect(levelReached(h, { value: 1 })).toBe(-1);
        expect(levelReached(h, { value: 2 })).toBe(0);
        expect(levelReached(h, { value: 9 })).toBe(1);
    });

    it("limit: done while at or under the max, stretch for lower max", () => {
        const h = makeHabit({
            kind: "limit",
            levels: [
                { label: "", target: 3 },
                { label: "", target: 1 },
            ],
        });
        expect(levelReached(h, undefined)).toBe(1);
        expect(levelReached(h, { value: 2 })).toBe(0);
        expect(levelReached(h, { value: 4 })).toBe(-1);
    });

    it("isDone mirrors levelReached", () => {
        const h = makeHabit({
            kind: "timer",
            levels: [{ label: "", target: 5 }],
        });
        expect(isDone(h, { value: 4 })).toBe(false);
        expect(isDone(h, { value: 5 })).toBe(true);
    });
});

describe("nextLevel", () => {
    const pushUps = makeHabit({
        kind: "count",
        levels: [
            { label: "2", target: 2 },
            { label: "10", target: 10 },
            { label: "25", target: 25 },
        ],
    });

    it("is the tiny version before anything is logged", () => {
        expect(nextLevel(pushUps, undefined)).toBe(0);
    });

    it("is the level after the highest one reached", () => {
        expect(nextLevel(pushUps, { value: 12 })).toBe(2);
    });

    it("is -1 once the top level is reached", () => {
        expect(nextLevel(pushUps, { value: 30 })).toBe(-1);
    });

    it("is -1 for a limit, which has nothing to reach for", () => {
        expect(
            nextLevel(
                {
                    ...pushUps,
                    kind: "limit",
                    levels: [{ label: "2", target: 2 }],
                },
                { value: 0 },
            ),
        ).toBe(-1);
    });
});

describe("shownLevels", () => {
    const ladder = makeHabit({
        kind: "check",
        levels: [
            { label: "Open a job board", target: 1 },
            { label: "Find a job", target: 1 },
            { label: "Apply to one", target: 1 },
        ],
    });

    it("shows only the tiny version until it is done", () => {
        expect(shownLevels(ladder, undefined)).toEqual([0]);
    });

    it("shows the level reached and the one after it", () => {
        expect(shownLevels(ladder, { value: 1, level: 1 })).toEqual([1, 2]);
    });

    it("shows only the top level once it is reached", () => {
        expect(shownLevels(ladder, { value: 1, level: 2 })).toEqual([2]);
    });

    it("shows a limit's one level", () => {
        const limit = makeHabit({
            kind: "limit",
            levels: [{ label: "At most 2", target: 2 }],
        });
        expect(shownLevels(limit, { value: 5 })).toEqual([0]);
    });
});

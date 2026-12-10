import { describe, expect, it } from "vite-plus/test";
import { isDone, levelReached } from "../src/progress.ts";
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

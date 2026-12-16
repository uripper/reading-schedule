/**
 * Persona: a Tiny Habits coach. Recipes must read as plain sentences, the tiny version must always be the floor,
 * and troubleshooting must fire for every kind of habit that keeps slipping.
 */
import { describe, expect, it } from "vite-plus/test";
import { afterI, recipe } from "../src/chain.ts";
import { isDone, levelReached } from "../src/progress.ts";
import { needsCheck } from "../src/stats.ts";
import { makeHabit } from "./fixtures.ts";

describe("Tiny Habits coach: recipes", () => {
    it("reads After I [anchor], I will [tiny version].", () => {
        expect(recipe("Brush my teeth", "Floss one tooth")).toBe(
            "After I brush my teeth, I will floss one tooth.",
        );
    });

    it("does not double the prefix when the anchor already starts with After I", () => {
        expect(afterI("After I brush my teeth")).toBe("After I brush my teeth");
    });

    it("keeps acronyms intact when lowering the first letter", () => {
        expect(recipe("pour my coffee", "SMS my mom")).toBe(
            "After I pour my coffee, I will SMS my mom.",
        );
    });
});

describe("Tiny Habits coach: the tiny version is the floor", () => {
    it("counts every level below a reached stretch", () => {
        const habit = makeHabit({
            levels: [
                { label: "One tooth", target: 1 },
                { label: "Half", target: 1 },
                { label: "All", target: 1 },
            ],
        });
        expect(levelReached(habit, { value: 1, level: 2 })).toBe(2);
    });

    it("does not count a day that misses the tiny version's target", () => {
        const habit = makeHabit({
            kind: "count",
            unit: "push-ups",
            levels: [
                { label: "Tiny", target: 5 },
                { label: "Stretch", target: 3 },
            ],
        });
        expect(isDone(habit, { value: 3 })).toBe(false);
    });
});

describe("Tiny Habits coach: troubleshooting", () => {
    it("asks what got in the way after a check habit is missed 2 of the last 3 days", () => {
        const habit = makeHabit({ startDate: "2026-12-01" });
        expect(
            needsCheck(habit, { "2026-12-07": { value: 1 } }, "2026-12-10"),
        ).toBe(true);
    });

    it("asks what got in the way after a limit is broken 2 of the last 3 days", () => {
        const coffee = makeHabit({
            kind: "limit",
            unit: "coffees",
            levels: [{ label: "At most 2", target: 2 }],
            startDate: "2026-12-01",
        });
        const log = {
            "2026-12-07": { value: 1 },
            "2026-12-08": { value: 5 },
            "2026-12-09": { value: 5 },
        };
        expect(needsCheck(coffee, log, "2026-12-10")).toBe(true);
    });
});

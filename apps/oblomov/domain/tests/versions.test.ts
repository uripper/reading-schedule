import { describe, expect, it } from "vite-plus/test";
import { completionRate, needsCheck } from "../src/stats.ts";
import { streaks } from "../src/streak.ts";
import { applyEdit, asOf } from "../src/versions.ts";
import { makeHabit } from "./fixtures.ts";

const count = (target: number) => [{ label: "", target }];

describe("applyEdit", () => {
    it("keeps the old settings for past days when targets change", () => {
        const old = makeHabit({
            kind: "count",
            levels: count(10),
            startDate: "2026-03-01",
        });
        const edited = applyEdit(
            old,
            { ...old, levels: count(20) },
            "2026-03-18",
        );
        expect(asOf(edited, "2026-03-17").levels).toEqual(count(10));
        expect(asOf(edited, "2026-03-18").levels).toEqual(count(20));
    });

    it("doesn't add history for name-only edits", () => {
        const old = makeHabit({ startDate: "2026-03-01" });
        expect(
            applyEdit(old, { ...old, name: "New" }, "2026-03-18").past ?? [],
        ).toEqual([]);
    });

    it("a second change on the same day replaces the first", () => {
        const old = makeHabit({
            kind: "count",
            levels: count(10),
            startDate: "2026-03-01",
        });
        const once = applyEdit(
            old,
            { ...old, levels: count(20) },
            "2026-03-18",
        );
        const twice = applyEdit(
            once,
            { ...once, levels: count(30) },
            "2026-03-18",
        );
        expect(twice.past).toHaveLength(1);
        expect(asOf(twice, "2026-03-17").levels).toEqual(count(10));
    });

    it("habits made today have no history to keep", () => {
        const old = makeHabit({ startDate: "2026-03-18" });
        expect(
            applyEdit(old, { ...old, levels: count(5) }, "2026-03-18").past ??
                [],
        ).toEqual([]);
    });
});

describe("history after an edit", () => {
    const log = Object.fromEntries(
        Array.from({ length: 17 }, (_, i) => [
            `2026-03-${String(i + 1).padStart(2, "0")}`,
            { value: 12 },
        ]),
    );

    it("raising a target keeps the streak and raises no warning", () => {
        const old = makeHabit({
            kind: "count",
            levels: count(10),
            startDate: "2026-03-01",
        });
        const edited = applyEdit(
            old,
            { ...old, levels: count(20) },
            "2026-03-18",
        );
        expect(streaks(edited, log, "2026-03-18").current).toBe(17);
        expect(needsCheck(edited, log, "2026-03-18")).toBe(false);
    });

    it("changing the schedule keeps the past rate", () => {
        const old = makeHabit({ startDate: "2026-03-01" });
        const sparse = {
            "2026-03-02": { value: 1 },
            "2026-03-03": { value: 1 },
        };
        const before = completionRate(old, sparse, {
            today: "2026-03-18",
            days: 30,
        });
        const edited = applyEdit(
            old,
            { ...old, schedule: { type: "weekdays", days: [1, 2] } },
            "2026-03-18",
        );
        expect(
            completionRate(edited, sparse, { today: "2026-03-18", days: 30 }),
        ).toBe(before);
    });
});

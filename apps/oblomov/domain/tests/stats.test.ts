import { describe, expect, it } from "vite-plus/test";
import { completionRate, dayHistory, needsCheck } from "../src/stats.ts";
import { makeHabit } from "./fixtures.ts";

const done = { value: 1 };

describe("completionRate", () => {
    it("is done days / scheduled days in the window, ignoring today if not done", () => {
        const h = makeHabit({ startDate: "2026-03-01" });
        const log = { "2026-03-01": done, "2026-03-03": done };
        expect(completionRate(h, log, { today: "2026-03-05", days: 30 })).toBe(
            0.5,
        );
    });

    it("weekly: hitting every weekly goal is 100%, and the unfinished week isn't counted yet", () => {
        // Wed 18 Mar; weeks start Mon 2, 9, 16 Mar. Goal 3/week, met in both full weeks.
        const h = makeHabit({
            startDate: "2026-03-02",
            schedule: { type: "weekly", times: 3 },
        });
        const log = Object.fromEntries(
            [
                "2026-03-02",
                "2026-03-04",
                "2026-03-06",
                "2026-03-09",
                "2026-03-11",
                "2026-03-13",
            ].map((d) => [d, done]),
        );
        expect(completionRate(h, log, { today: "2026-03-18", days: 30 })).toBe(
            1,
        );
    });

    it("weekly: a week with 1 of 3 counts as a third", () => {
        const h = makeHabit({
            startDate: "2026-03-02",
            schedule: { type: "weekly", times: 3 },
        });
        const log = Object.fromEntries(
            ["2026-03-02", "2026-03-04", "2026-03-06", "2026-03-09"].map(
                (d) => [d, done],
            ),
        );
        expect(
            completionRate(h, log, { today: "2026-03-18", days: 30 }),
        ).toBeCloseTo(4 / 6);
    });

    it("limit: today isn't counted until the day is over", () => {
        const h = makeHabit({
            kind: "limit",
            startDate: "2026-03-17",
            levels: [{ label: "", target: 2 }],
        });
        expect(
            completionRate(
                h,
                { "2026-03-17": { value: 5 } },
                { today: "2026-03-18", days: 30 },
            ),
        ).toBe(0);
    });

    it("leaves skipped days out", () => {
        const h = makeHabit({ startDate: "2026-03-01" });
        const log = {
            "2026-03-01": done,
            "2026-03-02": { value: 0, skipped: true },
            "2026-03-03": done,
        };
        expect(completionRate(h, log, { today: "2026-03-04", days: 30 })).toBe(
            1,
        );
    });

    it("is 0 when nothing is scheduled yet", () => {
        const h = makeHabit({ startDate: "2026-03-05" });
        expect(completionRate(h, {}, { today: "2026-03-05", days: 30 })).toBe(
            0,
        );
    });
});

describe("dayHistory", () => {
    it("lists each day with done/scheduled counts across habits", () => {
        const a = makeHabit({ id: "a", startDate: "2026-03-01" });
        const b = makeHabit({ id: "b", startDate: "2026-03-02" });
        const log = { a: { "2026-03-02": done }, b: { "2026-03-02": done } };
        expect(
            dayHistory([a, b], log, { today: "2026-03-02", days: 2 }),
        ).toEqual([
            { date: "2026-03-01", done: 0, scheduled: 1 },
            { date: "2026-03-02", done: 2, scheduled: 2 },
        ]);
    });
});

describe("needsCheck", () => {
    it("flags a habit missed on 2 of the last 3 scheduled days", () => {
        const h = makeHabit({ startDate: "2026-03-01" });
        expect(needsCheck(h, { "2026-03-03": done }, "2026-03-05")).toBe(true);
        expect(
            needsCheck(
                h,
                { "2026-03-03": done, "2026-03-04": done },
                "2026-03-05",
            ),
        ).toBe(false);
    });

    it("clears once the habit is done today", () => {
        const h = makeHabit({ startDate: "2026-03-01" });
        expect(
            needsCheck(
                h,
                { "2026-03-03": done, "2026-03-05": done },
                "2026-03-05",
            ),
        ).toBe(false);
    });

    it("clears when today is skipped", () => {
        const h = makeHabit({ startDate: "2026-03-01" });
        expect(
            needsCheck(
                h,
                {
                    "2026-03-03": done,
                    "2026-03-05": { value: 0, skipped: true },
                },
                "2026-03-05",
            ),
        ).toBe(false);
    });

    it("ignores skipped days", () => {
        const h = makeHabit({ startDate: "2026-03-01" });
        const skip = { value: 0, skipped: true };
        expect(
            needsCheck(
                h,
                { "2026-03-02": done, "2026-03-03": skip, "2026-03-04": skip },
                "2026-03-05",
            ),
        ).toBe(false);
    });

    it("does not flag new habits", () => {
        const h = makeHabit({ startDate: "2026-03-04" });
        expect(needsCheck(h, {}, "2026-03-05")).toBe(false);
    });
});

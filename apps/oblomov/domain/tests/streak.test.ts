import { describe, expect, it } from "vite-plus/test";
import { streaks } from "../src/streak.ts";
import { makeHabit } from "./fixtures.ts";

const done = { value: 1 };

describe("streaks", () => {
    it("counts consecutive done days; today not done yet does not break it", () => {
        const h = makeHabit({ startDate: "2026-03-01" });
        const log = {
            "2026-03-02": done,
            "2026-03-03": done,
            "2026-03-04": done,
        };
        expect(streaks(h, log, "2026-03-05")).toEqual({
            current: 3,
            best: 3,
            unit: "day",
        });
    });

    it("a missed past day resets current but keeps best", () => {
        const h = makeHabit({ startDate: "2026-03-01" });
        const log = {
            "2026-03-01": done,
            "2026-03-02": done,
            "2026-03-03": done,
            "2026-03-05": done,
        };
        expect(streaks(h, log, "2026-03-05")).toEqual({
            current: 1,
            best: 3,
            unit: "day",
        });
    });

    it("unscheduled days do not break a streak", () => {
        const h = makeHabit({
            startDate: "2026-03-01",
            schedule: { type: "weekdays", days: [1, 3, 5] },
        });
        // Mon 2, Wed 4, Fri 6, Mon 9
        const log = {
            "2026-03-02": done,
            "2026-03-04": done,
            "2026-03-06": done,
            "2026-03-09": done,
        };
        expect(streaks(h, log, "2026-03-10").current).toBe(4);
    });

    it("limit: today doesn't count until it's over, and going over today doesn't break it yet", () => {
        const h = makeHabit({
            kind: "limit",
            startDate: "2026-03-01",
            levels: [{ label: "", target: 2 }],
        });
        expect(
            streaks(h, { "2026-03-02": { value: 4 } }, "2026-03-05").current,
        ).toBe(2);
        expect(
            streaks(
                h,
                { "2026-03-02": { value: 4 }, "2026-03-05": { value: 4 } },
                "2026-03-05",
            ).current,
        ).toBe(2);
    });

    it("skipped days count neither for nor against the streak", () => {
        const h = makeHabit({ startDate: "2026-03-01" });
        const log = {
            "2026-03-02": done,
            "2026-03-03": { value: 0, skipped: true },
            "2026-03-04": done,
        };
        expect(streaks(h, log, "2026-03-05").current).toBe(2);
    });

    it("weekly target counts weeks; the current week is in progress", () => {
        const h = makeHabit({
            startDate: "2026-03-02",
            schedule: { type: "weekly", times: 2 },
        });
        const log = {
            "2026-03-02": done,
            "2026-03-04": done, // week 1 ok
            "2026-03-10": done,
            "2026-03-12": done, // week 2 ok
            "2026-03-16": done, // week 3 in progress
        };
        expect(streaks(h, log, "2026-03-17")).toEqual({
            current: 2,
            best: 2,
            unit: "week",
        });
    });
});

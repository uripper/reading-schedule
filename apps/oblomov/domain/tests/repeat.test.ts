import { describe, expect, it } from "vite-plus/test";
import { range } from "../src/dates.ts";
import { reminderDays } from "../src/reminders.ts";
import {
    extendStart,
    isComplete,
    isDue,
    isScheduled,
    isShown,
    nextDue,
} from "../src/schedule.ts";
import { completionRate, dayHistory, needsCheck } from "../src/stats.ts";
import { streaks } from "../src/streak.ts";
import type { Schedule } from "../src/types.ts";
import { applyEdit } from "../src/versions.ts";
import { makeHabit } from "./fixtures.ts";

const done = { value: 1 };
const habit = (schedule: Schedule, startDate = "2026-01-01") =>
    makeHabit({ schedule, startDate });
const shows = (schedule: Schedule, from: string, to: string) =>
    range(from, to).filter((d) => isScheduled(habit(schedule), d));

describe("monthly on dates", () => {
    it("shows on each chosen date", () => {
        expect(
            shows({ type: "dates", days: [1, 15] }, "2026-03-01", "2026-04-02"),
        ).toEqual(["2026-03-01", "2026-03-15", "2026-04-01"]);
    });

    it("moves to the last day in shorter months, including leap years", () => {
        expect(
            shows({ type: "dates", days: [31] }, "2026-02-01", "2026-05-01"),
        ).toEqual(["2026-02-28", "2026-03-31", "2026-04-30"]);
        expect(
            shows({ type: "dates", days: [30] }, "2028-02-01", "2028-02-29"),
        ).toEqual(["2028-02-29"]);
    });

    it("counts a streak in months, and a date still to come doesn't break it", () => {
        const h = habit({ type: "dates", days: [20] });
        const log = { "2026-01-20": done, "2026-02-20": done };
        expect(streaks(h, log, "2026-03-18")).toEqual({
            current: 2,
            best: 2,
            unit: "month",
        });
        expect(streaks(h, log, "2026-04-01").current).toBe(0);
    });

    it("needs every chosen date for the month to count", () => {
        const h = habit({ type: "dates", days: [1, 15] }, "2026-02-01");
        expect(streaks(h, { "2026-02-01": done }, "2026-03-01").best).toBe(0);
        expect(
            streaks(h, { "2026-02-01": done, "2026-02-15": done }, "2026-03-01")
                .best,
        ).toBe(1);
    });

    it("leaves a skipped month out of the streak", () => {
        const h = habit({ type: "dates", days: [1] });
        const log = {
            "2026-01-01": done,
            "2026-02-01": { value: 0, skipped: true },
            "2026-03-01": done,
        };
        expect(streaks(h, log, "2026-03-18").current).toBe(2);
    });

    it("rates the past year, because 30 days can miss the date altogether", () => {
        const h = habit({ type: "dates", days: [1] });
        expect(
            completionRate(h, { "2026-01-01": done }, { today: "2026-01-31" }),
        ).toBe(1);
    });

    it("schedules a reminder for next month's date even when it is over 4 weeks away", () => {
        const h = { ...habit({ type: "dates", days: [1] }), reminder: "08:00" };
        expect(
            reminderDays(h, {}, { now: new Date(2026, 2, 2, 9), horizon: 28 }),
        ).toContain("2026-04-01");
    });
});

describe("monthly on a weekday", () => {
    it("shows on the first Saturday", () => {
        expect(
            shows({ type: "nth", week: 1, day: 6 }, "2026-03-01", "2026-04-30"),
        ).toEqual(["2026-03-07", "2026-04-04"]);
    });
    it("shows on the last Friday, whether fourth or fifth", () => {
        expect(
            shows(
                { type: "nth", week: -1, day: 5 },
                "2026-01-01",
                "2026-02-28",
            ),
        ).toEqual(["2026-01-30", "2026-02-27"]);
    });
});

describe("monthly on any day", () => {
    const h = habit({ type: "monthly", times: 1 });
    const log = { "2026-02-27": done, "2026-03-03": done };

    it("is due until done, then not until next month", () => {
        expect(isDue(h, "2026-03-02", log)).toBe(true);
        expect(isDue(h, "2026-03-03", log)).toBe(true);
        expect(isDue(h, "2026-03-04", log)).toBe(false);
        expect(isDue(h, "2026-04-01", log)).toBe(true);
    });
    it("leaves Today once the month's goal is met", () => {
        expect(isShown(h, "2026-03-03", log)).toBe(true);
        expect(isShown(h, "2026-03-04", log)).toBe(false);
        expect(
            isShown(h, "2026-03-04", {
                ...log,
                "2026-03-04": { value: 0, skipped: true },
            }),
        ).toBe(false);
        expect(nextDue(h, "2026-03-04", log)).toBe("2026-04-01");
    });
    it("keeps a day skipped before the goal is met on Today, so it can be undone", () => {
        expect(
            isShown(h, "2026-03-04", {
                "2026-03-04": { value: 0, skipped: true },
            }),
        ).toBe(true);
    });
    it("has a streak in months", () => {
        expect(streaks(h, log, "2026-03-18")).toEqual({
            current: 2,
            best: 2,
            unit: "month",
        });
    });
    it("counts a month done even when it was done before the 30-day window", () => {
        const start = habit({ type: "monthly", times: 1 }, "2026-02-01");
        expect(
            completionRate(
                start,
                { "2026-02-02": done },
                { today: "2026-03-18" },
            ),
        ).toBe(1);
    });
    it("never asks what got in the way of a day you didn't have to do it", () => {
        expect(needsCheck(h, {}, "2026-03-18")).toBe(false);
    });
    it.each(["monthly", "weekly"] as const)(
        "%s: free days aren't charted as missed",
        (type) => {
            const days = dayHistory(
                [habit({ type, times: 1 })],
                { h1: { "2026-03-18": done } },
                { today: "2026-03-18", days: 3 },
            );
            expect(days.map((d) => [d.done, d.scheduled])).toEqual([
                [0, 0],
                [0, 0],
                [1, 1],
            ]);
        },
    );
});

describe("weekly rate", () => {
    it("isn't lowered by the 30-day window cutting a good week in half", () => {
        // Window starts Tue 17 Feb; that week's goal was met on Mon 16 and Wed 18 Feb.
        const h = habit({ type: "weekly", times: 2 }, "2026-02-16");
        const log = Object.fromEntries(
            [
                "2026-02-16",
                "2026-02-18",
                "2026-02-23",
                "2026-02-24",
                "2026-03-02",
                "2026-03-03",
                "2026-03-09",
                "2026-03-10",
            ].map((d) => [d, done]),
        );
        expect(completionRate(h, log, { today: "2026-03-18" })).toBe(1);
    });
});

describe("every N days", () => {
    const bins: Schedule = { type: "interval", every: 14, from: "2026-03-19" };

    it("can count from a chosen day", () => {
        const h = habit(bins, "2026-03-18");
        expect(
            range("2026-03-18", "2026-04-10").filter((d) => isScheduled(h, d)),
        ).toEqual(["2026-03-19", "2026-04-02"]);
    });
    it("keeps the chosen day when an earlier day is logged", () => {
        expect(
            isScheduled(
                extendStart(habit(bins, "2026-03-18"), "2026-03-10"),
                "2026-03-19",
            ),
        ).toBe(true);
    });
    it("starts from the edit when changed from another repeat", () => {
        const edited = applyEdit(
            habit({ type: "daily" }),
            habit({ type: "interval", every: 3, from: "2026-03-18" }),
            "2026-03-18",
        );
        expect(nextDue(edited, "2026-03-18", {})).toBe("2026-03-18");
        expect(nextDue(edited, "2026-03-19", {})).toBe("2026-03-21");
    });
});

describe("nextDue", () => {
    it("finds the next chosen weekday", () => {
        expect(
            nextDue(habit({ type: "weekdays", days: [0] }), "2026-03-18", {}),
        ).toBe("2026-03-22");
    });
    it("is null when no day is chosen", () => {
        expect(
            nextDue(habit({ type: "weekdays", days: [] }), "2026-03-18", {}),
        ).toBeNull();
    });
});

describe("isComplete", () => {
    it("needs at least one chosen day", () => {
        expect(isComplete({ type: "weekdays", days: [] })).toBe(false);
        expect(isComplete({ type: "dates", days: [] })).toBe(false);
        expect(isComplete({ type: "dates", days: [3] })).toBe(true);
        expect(isComplete({ type: "daily" })).toBe(true);
    });
});

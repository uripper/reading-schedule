/**
 * Persona: a statistician. Streaks and rates must follow the same rules: unscheduled, skipped, and in-progress
 * periods never count against the user.
 */
import { describe, expect, it } from "vite-plus/test";
import { range } from "../src/dates.ts";
import { completionRate } from "../src/stats.ts";
import { streaks } from "../src/streak.ts";
import type { HabitLog } from "../src/types.ts";
import { makeHabit } from "./fixtures.ts";

const TODAY = "2026-12-10";
const skipped = (from: string, to: string): HabitLog =>
    Object.fromEntries(
        range(from, to).map((day) => [day, { value: 0, skipped: true }]),
    );

describe("Statistician: daily streaks", () => {
    it("are not broken by an unscheduled day", () => {
        const habit = makeHabit({
            startDate: "2026-12-07",
            schedule: { type: "weekdays", days: [1, 3, 4] },
        });
        const log = { "2026-12-07": { value: 1 }, "2026-12-09": { value: 1 } };
        expect(streaks(habit, log, TODAY).current).toBe(2);
    });

    it("are not broken by a skipped day", () => {
        const habit = makeHabit({ startDate: "2026-12-07" });
        const log = {
            "2026-12-07": { value: 1 },
            "2026-12-08": { value: 0, skipped: true },
            "2026-12-09": { value: 1 },
        };
        expect(streaks(habit, log, TODAY).current).toBe(2);
    });

    it("are not broken by today still being in progress", () => {
        const habit = makeHabit({ startDate: "2026-12-08" });
        const log = { "2026-12-08": { value: 1 }, "2026-12-09": { value: 1 } };
        expect(streaks(habit, log, TODAY).current).toBe(2);
    });
});

describe("Statistician: weekly goals", () => {
    const weekly = makeHabit({
        startDate: "2026-11-23",
        schedule: { type: "weekly", times: 1 },
    });
    const log: HabitLog = {
        "2026-11-24": { value: 1 },
        ...skipped("2026-11-30", "2026-12-06"),
        "2026-12-08": { value: 1 },
    };

    it("leave a fully skipped week out of the rate", () => {
        expect(completionRate(weekly, log, { today: TODAY, days: 21 })).toBe(1);
    });

    it("do not break the streak over a fully skipped week", () => {
        expect(streaks(weekly, log, TODAY).current).toBe(2);
    });
});

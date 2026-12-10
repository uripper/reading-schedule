import { describe, expect, it } from "vite-plus/test";
import { isDue, isScheduled } from "../src/schedule.ts";
import { makeHabit } from "./fixtures.ts";

describe("isScheduled", () => {
    it("daily is every day from the start date", () => {
        const h = makeHabit({ startDate: "2026-03-10" });
        expect(isScheduled(h, "2026-03-09")).toBe(false);
        expect(isScheduled(h, "2026-03-10")).toBe(true);
        expect(isScheduled(h, "2026-07-01")).toBe(true);
    });

    it("weekdays only on chosen days (0 = Sunday)", () => {
        const h = makeHabit({ schedule: { type: "weekdays", days: [1, 3] } });
        expect(isScheduled(h, "2026-03-02")).toBe(true); // Monday
        expect(isScheduled(h, "2026-03-03")).toBe(false); // Tuesday
        expect(isScheduled(h, "2026-03-04")).toBe(true); // Wednesday
    });

    it("interval repeats every N days counted from the start date", () => {
        const h = makeHabit({
            startDate: "2026-03-01",
            schedule: { type: "interval", every: 3 },
        });
        expect(isScheduled(h, "2026-03-01")).toBe(true);
        expect(isScheduled(h, "2026-03-02")).toBe(false);
        expect(isScheduled(h, "2026-03-04")).toBe(true);
    });

    it("weekly target can be done on any day", () => {
        const h = makeHabit({ schedule: { type: "weekly", times: 3 } });
        expect(isScheduled(h, "2026-03-03")).toBe(true);
    });
});

describe("weekly goals", () => {
    const gym = makeHabit({
        schedule: { type: "weekly", times: 2 },
        startDate: "2026-03-01",
    });

    it("stop being due once the week's goal is met", () => {
        const log = { "2026-03-16": { value: 1 }, "2026-03-17": { value: 1 } };
        expect(isDue(gym, "2026-03-18", log)).toBe(false);
        expect(isDue(gym, "2026-03-17", log)).toBe(true);
    });

    it("stay due while the goal isn't met", () => {
        expect(isDue(gym, "2026-03-18", { "2026-03-16": { value: 1 } })).toBe(
            true,
        );
    });
});

import { describe, expect, it } from "vite-plus/test";
import {
    daysBetween,
    range,
    shift,
    toKey,
    weekday,
    weekStart,
} from "../src/dates.ts";

describe("dates", () => {
    it("shifts across month and year ends", () => {
        expect(shift("2026-02-28", 1)).toBe("2026-03-01");
        expect(shift("2026-01-01", -1)).toBe("2025-12-31");
        expect(shift("2028-02-28", 1)).toBe("2028-02-29");
    });

    it("counts days between, ignoring daylight saving", () => {
        expect(daysBetween("2026-03-01", "2026-04-01")).toBe(31);
        expect(daysBetween("2026-10-20", "2026-11-05")).toBe(16);
    });

    it("knows weekdays and Monday week starts", () => {
        expect(weekday("2026-03-18")).toBe(3);
        expect(weekStart("2026-03-18")).toBe("2026-03-16");
        expect(weekStart("2026-03-22")).toBe("2026-03-16");
    });

    it("lists an inclusive range", () => {
        expect(range("2026-03-30", "2026-04-02")).toEqual([
            "2026-03-30",
            "2026-03-31",
            "2026-04-01",
            "2026-04-02",
        ]);
        expect(range("2026-03-02", "2026-03-01")).toEqual([]);
    });

    it("formats local dates", () => {
        expect(toKey(new Date(2026, 2, 5, 23, 59))).toBe("2026-03-05");
    });

    it("is fast enough for years of history", () => {
        const t = Date.now();
        for (let i = 0; i < 30; i++) {
            range("2024-03-18", "2026-03-18");
        }
        expect(Date.now() - t).toBeLessThan(100);
    });
});

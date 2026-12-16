/**
 * Persona: a harsh, opinionated user. Types durations the way people actually write them and expects timers to
 * behave like a stopwatch.
 */
import { describe, expect, it } from "vite-plus/test";
import { timerDay } from "../src/log.ts";
import { formatDuration, parseDuration, sessionMinutes } from "../src/timer.ts";

describe("Harsh user: typing a duration", () => {
    it("reads minutes and m:ss", () => {
        expect(parseDuration("10")).toBe(10);
        expect(parseDuration("3:20")).toBeCloseTo(3 + 20 / 60);
    });

    it("reads half a minute typed as .5", () => {
        expect(parseDuration(".5")).toBe(0.5);
    });

    it("refuses seconds past 59", () => {
        expect(parseDuration("3:75")).toBeNull();
    });
});

describe("Harsh user: timers", () => {
    it("ignores a start-then-stop mis-tap", () => {
        expect(sessionMinutes(0, 4000)).toBe(0);
    });

    it("counts a session across midnight for the evening it started", () => {
        const LATE_EVENING = new Date(2026, 11, 9, 23, 50).getTime();
        expect(timerDay("2026-12-10", LATE_EVENING)).toBe("2026-12-09");
    });

    it("shows hours once a session passes an hour", () => {
        expect(formatDuration(65.5)).toBe("1:05:30");
    });
});

import { describe, expect, it } from "vite-plus/test";
import { stopTimer } from "../src/log.ts";
import {
    formatDuration,
    isLongSession,
    parseDuration,
    sessionMinutes,
    targetAt,
} from "../src/timer.ts";
import { makeHabit } from "./fixtures.ts";

const m = (min: number, s = 0) => (min * 60 + s) * 1000;

describe("timer sessions", () => {
    it("keep every second", () => {
        let log = {};
        for (let i = 0; i < 30; i++) {
            log = stopTimer(
                log,
                { habitId: "p", day: "2026-03-18" },
                { startedAt: 0, stoppedAt: m(0, 20) },
            );
        }
        expect(
            (log as Record<string, Record<string, { value: number }>>).p?.[
                "2026-03-18"
            ]?.value,
        ).toBe(10);
    });

    it("count 1:50 as 1:50", () => {
        expect(sessionMinutes(0, m(1, 50))).toBeCloseTo(110 / 60);
    });

    it("ignore an accidental start under 5 seconds", () => {
        expect(sessionMinutes(0, m(0, 4))).toBe(0);
        expect(
            stopTimer(
                {},
                { habitId: "p", day: "2026-03-18" },
                { startedAt: 0, stoppedAt: m(0, 4) },
            ).p?.["2026-03-18"],
        ).toBeUndefined();
    });

    it("flag sessions over 3 hours as probably forgotten", () => {
        expect(isLongSession(0, m(180, 1))).toBe(true);
        expect(isLongSession(0, m(90))).toBe(false);
    });
});

describe("durations", () => {
    it("format as m:ss or h:mm:ss", () => {
        expect(formatDuration(20 / 60)).toBe("0:20");
        expect(formatDuration(10)).toBe("10:00");
        expect(formatDuration(65 + 5 / 60)).toBe("1:05:05");
    });

    it("parse minutes, m:ss and h:mm:ss", () => {
        expect(parseDuration("10")).toBe(10);
        expect(parseDuration("2.5")).toBe(2.5);
        expect(parseDuration("3:20")).toBeCloseTo(200 / 60);
        expect(parseDuration("1:05:00")).toBe(65);
        expect(parseDuration("abc")).toBeNull();
        expect(parseDuration("3:75")).toBeNull();
    });
});

describe("targetAt", () => {
    const meditate = makeHabit({
        kind: "timer",
        levels: [
            { label: "", target: 10 },
            { label: "", target: 20 },
        ],
    });

    it("is when the running timer reaches the next target", () => {
        expect(targetAt(meditate, { value: 4 }, 0)).toBe(m(6));
        expect(targetAt(meditate, { value: 12 }, 0)).toBe(m(8));
    });

    it("is null once every target is reached", () => {
        expect(targetAt(meditate, { value: 25 }, 0)).toBeNull();
    });

    it("skips ticked levels of a mixed habit", () => {
        const mixed = makeHabit({
            kind: "timer",
            levels: [
                { label: "Sit down", target: 1, check: true },
                { label: "", target: 10 },
            ],
        });
        expect(targetAt(mixed, undefined, 0)).toBe(m(10));
    });
});

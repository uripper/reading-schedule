/**
 * Persona: a night-shift worker. Leaves the app open across midnight and forgets timers for hours.
 */
import { today } from "@oblomov/domain/dates";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";
import { habit, must } from "./helpers/app.ts";
import {
    buttonIn,
    mountWith,
    MS_PER_MINUTE,
    savedLog,
    timerHabit,
} from "./helpers/personas.ts";

const FOUR_HOURS_MS = 240 * MS_PER_MINUTE;

afterEach(() => {
    vi.useRealTimers();
});

describe("Night-shift worker: midnight", () => {
    it("logs a tap after midnight to the new day", () => {
        vi.useFakeTimers({ now: new Date(2026, 11, 10, 23, 59) });
        mountWith("#/today", { habits: [habit] }, today);
        vi.advanceTimersByTime(2 * MS_PER_MINUTE);
        document.dispatchEvent(new Event("visibilitychange"));
        globalThis.dispatchEvent(new Event("focus"));
        must<HTMLInputElement>('input[aria-label="Done: Floss"]').click();
        expect(Object.keys(savedLog("h1"))).toEqual(["2026-12-11"]);
    });
});

describe("Night-shift worker: forgotten timers", () => {
    const leftRunning = () =>
        mountWith("#/today", {
            habits: [timerHabit("t", "Meditate")],
            timers: { t: Date.now() - FOUR_HOURS_MS },
        });

    it("asks before logging a long run stopped from the card", () => {
        leftRunning();
        buttonIn(must(".habit-card"), "Stop").click();
        expect(document.querySelector("dialog")).not.toBeNull();
    });

    it("asks before logging a long run stopped from the top bar", () => {
        leftRunning();
        buttonIn(must(".timer-bar"), "Stop").click();
        expect(document.querySelector("dialog")).not.toBeNull();
    });

    it("offers to discard a long run", () => {
        leftRunning();
        buttonIn(must(".habit-card"), "Stop").click();
        const choices = [...must("dialog").querySelectorAll("button")].map(
            (b) => b.textContent,
        );
        expect(choices).toContain("Discard");
        buttonIn(must("dialog"), "Discard").click();
        expect(savedLog("t")).toEqual({});
        expect(document.querySelector(".timer-bar")).toBeNull();
    });
});

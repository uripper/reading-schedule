/**
 * Persona: a harsh, opinionated user. Uses the app fast and carelessly, and expects it never to lose a tap,
 * a typed value, or their place.
 */
import { afterEach, describe, expect, it, vi } from "vite-plus/test";
import { click, empty, habit, mount, must } from "./helpers/app.ts";
import {
    countHabit,
    mountWith,
    savedLog,
    timerHabit,
} from "./helpers/personas.ts";

const MS_PER_SECOND = 1000;

afterEach(() => {
    vi.useRealTimers();
});

describe("Harsh user: logging a forgotten day", () => {
    it("stays on that day after ticking it", () => {
        mount("#/habit/h1", { ...empty, habits: [habit] });
        click("Previous day");
        must<HTMLButtonElement>('main button[data-key="level-h1-0"]').click();
        expect(savedLog("h1")["2026-12-09"]?.value).toBe(1);
        expect(
            must<HTMLButtonElement>(
                'main button[data-key="level-h1-0"]',
            ).getAttribute("aria-pressed"),
        ).toBe("true");
    });
});

describe("Harsh user: typing an amount", () => {
    it("logs it when Enter submits the form", () => {
        mount("#/today", { ...empty, habits: [countHabit] });
        click("0 / 1");
        must<HTMLInputElement>("dialog input").value = "15";
        must<HTMLFormElement>("dialog form").requestSubmit();
        expect(savedLog("h1")["2026-12-10"]?.value).toBe(15);
    });
});

describe("Harsh user: timers", () => {
    it("counts up on the card while running", () => {
        vi.useFakeTimers({ now: new Date(2026, 11, 10, 9, 0) });
        mountWith("#/today", {
            habits: [timerHabit("t", "Meditate")],
            timers: { t: Date.now() },
        });
        vi.advanceTimersByTime(65 * MS_PER_SECOND);
        expect(must(".habit-card .btn-figure").textContent).toBe(
            "1:05 / 1 min",
        );
    });
});

describe("Harsh user: editing a chain", () => {
    it("keeps a typed name when a step is moved", () => {
        mount("#/chain/c", {
            ...empty,
            chains: [
                {
                    id: "c",
                    name: "Morning",
                    steps: [
                        { id: "a", type: "note", text: "Make coffee" },
                        { id: "b", type: "note", text: "Open window" },
                    ],
                },
            ],
        });
        must<HTMLInputElement>('input[name="name"]').value = "Evening";
        click("Move down");
        expect(must<HTMLInputElement>('input[name="name"]').value).toBe(
            "Evening",
        );
    });
});

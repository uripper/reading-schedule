/**
 * Persona: a statistician, on screen. The history heatmap marks only scheduled days as missed.
 */
import { describe, expect, it } from "vite-plus/test";
import { empty, habit, mount } from "./helpers/app.ts";

const dayClass = (monthDay: string): string =>
    [...document.querySelectorAll(".heatmap-day")].find(
        (square) => square.textContent === monthDay,
    )?.className ?? "";

describe("Statistician: the history heatmap", () => {
    it("marks a scheduled day with nothing logged as missed", () => {
        mount("#/habit/h1", {
            ...empty,
            habits: [{ ...habit, startDate: "2026-12-01" }],
        });
        expect(dayClass("12-09")).toContain("missed");
    });

    it("does not mark an unscheduled day as missed", () => {
        mount("#/habit/h1", {
            ...empty,
            habits: [
                {
                    ...habit,
                    startDate: "2026-12-01",
                    schedule: { type: "weekdays", days: [4] },
                },
            ],
        });
        expect(dayClass("12-09")).not.toContain("missed");
    });

    it("does not mark a day before the habit started as missed", () => {
        mount("#/habit/h1", { ...empty, habits: [habit] });
        expect(dayClass("12-01")).not.toContain("missed");
    });
});

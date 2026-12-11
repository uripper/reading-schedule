/**
 * Persona: a newcomer on a habit's page. Numbers carry their units, and every action says what it does before
 * it is tapped.
 */
import { describe, expect, it } from "vite-plus/test";
import { empty, habit, mount, must } from "./helpers/app.ts";
import { hintFor, mainText } from "./helpers/newcomer.ts";

const openHabit = (overrides = {}): void =>
    mount("#/habit/h1", { ...empty, habits: [{ ...habit, ...overrides }] });

const buttonNamed = (text: string): HTMLButtonElement | undefined =>
    [...document.querySelectorAll<HTMLButtonElement>("main button")].find((b) =>
        b.textContent.startsWith(text),
    );

describe("Newcomer: numbers on a habit page", () => {
    it("gives streaks a unit", () => {
        openHabit();
        expect(must(".stat-grid").textContent).toMatch(/days?/u);
    });

    it("says what the rate is a share of", () => {
        openHabit();
        expect(must(".stat-grid").textContent).toMatch(/30 days/u);
    });
});

describe("Newcomer: explained actions", () => {
    it.each([
        ["Rehearse", /practi[cs]e|cue/iu],
        ["Archive", /hide|Today/iu],
        ["Skip", /sick|away|streak/iu],
        ["Move to top", /Today/iu],
    ])("explains %s", (label, explanation) => {
        openHabit();
        const action = buttonNamed(label);
        expect(action ? hintFor(action) : "").toMatch(explanation);
    });

    it("has a way back besides the tabs", () => {
        openHabit();
        expect(
            buttonNamed("Back") ?? document.querySelector("main a"),
        ).toBeTruthy();
    });
});

describe("Newcomer: the recipe and history", () => {
    it("labels the celebration", () => {
        openHabit({ celebration: "Say nice" });
        expect(mainText()).toMatch(/Celebrate[^.]*Say nice/u);
    });

    it("has a key for the history squares", () => {
        openHabit();
        const key = must("main").textContent;
        expect(key).toMatch(/Done/u);
        expect(key).toMatch(/Missed/u);
        expect(key).toMatch(/Skipped/u);
    });

    it("explains what Stretch means in the level list", () => {
        openHabit({
            levels: [
                { label: "One tooth", target: 1 },
                { label: "All teeth", target: 1 },
            ],
        });
        expect(mainText()).toMatch(/optional|good day|bigger/iu);
    });
});

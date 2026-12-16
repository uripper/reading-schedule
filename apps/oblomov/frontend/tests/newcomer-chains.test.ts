/**
 * Persona: a newcomer building a chain. The editor uses plain words, shows examples, and doesn't offer moves
 * that do nothing.
 */
import { describe, expect, it } from "vite-plus/test";
import { click, empty, habit, mount, must } from "./helpers/app.ts";
import {
    control,
    hasField,
    labels,
    mainText,
    ownText,
} from "./helpers/newcomer.ts";

const twoSteps = {
    ...empty,
    habits: [habit],
    chains: [
        {
            id: "c",
            name: "Morning",
            steps: [
                { id: "a", type: "note" as const, text: "Make coffee" },
                { id: "b", type: "habit" as const, habitId: "h1" },
            ],
        },
    ],
};
const stepButtons = (text: string): HTMLButtonElement[] =>
    [...document.querySelectorAll<HTMLButtonElement>("main button")].filter(
        (b) => b.textContent === text,
    );

describe("Newcomer: chain words", () => {
    it("says what a chain is without the word untracked", () => {
        mount("#/chains");
        expect(mainText()).not.toMatch(/untracked/iu);
    });

    it("calls a plain step something other than a note step", () => {
        mount("#/chain/new");
        expect(labels().map(ownText)).not.toContain("Note step");
    });

    it("explains that each habit's cue is the step before it", () => {
        mount("#/chain/c", twoSteps);
        expect(mainText()).toMatch(/step before/iu);
    });
});

describe("Newcomer: chain examples", () => {
    it("shows an example chain name", () => {
        mount("#/chain/new");
        expect(control("Name").placeholder).not.toBe("");
    });

    it("shows an example plain step", () => {
        mount("#/chain/new");
        const step = labels().find((label) => /step/iu.test(ownText(label)));
        expect(step?.querySelector("input")?.placeholder ?? "").not.toBe("");
    });
});

describe("Newcomer: chain editing", () => {
    it("shows a missing chain name on the Name field", () => {
        mount("#/chain/new");
        click("Save");
        expect(control("Name").getAttribute("aria-invalid")).toBe("true");
    });

    it("can't move the first step up", () => {
        mount("#/chain/c", twoSteps);
        expect(stepButtons("Move up")[0]?.disabled).toBe(true);
    });

    it("can't move the last step down", () => {
        mount("#/chain/c", twoSteps);
        expect(stepButtons("Move down").at(-1)?.disabled).toBe(true);
    });

    it("doesn't offer a habit that is already in the chain", () => {
        mount("#/chain/c", twoSteps);
        const offered = [
            ...must<HTMLSelectElement>('select[aria-label="Add habit"]')
                .options,
        ].map((option) => option.value);
        expect(offered).not.toContain("h1");
    });

    it("adds a habit as soon as it is picked", () => {
        mount("#/chain/c", {
            ...twoSteps,
            chains: [{ id: "c", name: "M", steps: [] }],
        });
        const pick = must<HTMLSelectElement>('select[aria-label="Add habit"]');
        pick.value = "h1";
        pick.dispatchEvent(new Event("change"));
        const steps = [...document.querySelectorAll("main .list-row span")].map(
            (span) => span.textContent,
        );
        expect(steps).toContain("Floss");
        expect(hasField("Name")).toBe(true);
    });
});

/**
 * Persona: an accessibility engineer using a screen reader and a keyboard. Every control has a distinct name and
 * state, focus survives a redraw, and navigation is announced.
 */
import { describe, expect, it } from "vite-plus/test";
import { click, day, empty, habit, mount, must } from "./helpers/app.ts";
import {
    accessibleName,
    countHabit,
    mountWith,
    timerHabit,
} from "./helpers/personas.ts";

describe("Accessibility engineer: names and states", () => {
    it("names the done buttons' group with the habit", () => {
        mount("#/today", { ...empty, habits: [habit] });
        const group = must('[role="group"][aria-label="Floss"]');
        expect(group.querySelector("button[aria-pressed]")).toBeTruthy();
    });

    it("marks the current tab", () => {
        mount("#/stats");
        expect(must('#mobileNav [aria-current="page"]').textContent).toBe(
            "Stats",
        );
    });

    it("names a group toggle without reading out arrow glyphs", () => {
        mount("#/today", { ...empty, habits: [habit] });
        expect(accessibleName(must(".group-toggle"))).not.toMatch(/[⌃⌄]/u);
    });

    it("names each running timer's Stop button after its habit", () => {
        const now = Date.now();
        mountWith("#/today", {
            habits: [timerHabit("a", "Meditate"), timerHabit("b", "Stretch")],
            timers: { a: now, b: now },
        });
        const names = [...document.querySelectorAll(".timer-bar button")].map(
            accessibleName,
        );
        expect(new Set(names).size).toBe(2);
    });
});

describe("Accessibility engineer: chains", () => {
    it("exposes whether a chain's note step is ticked", () => {
        mount("#/today", {
            ...empty,
            chains: [
                {
                    id: "c",
                    name: "Morning",
                    steps: [{ id: "s", type: "note", text: "Make coffee" }],
                },
            ],
        });
        const step = [...document.querySelectorAll("main button")].find(
            (button) => button.textContent === "Make coffee",
        );
        if (!step) {
            throw new Error("No Make coffee step");
        }
        const hasState =
            step.hasAttribute("aria-pressed") ||
            step.getAttribute("role") === "checkbox";
        expect(hasState).toBe(true);
    });
});

describe("Accessibility engineer: history", () => {
    it("says whether each history square was done", () => {
        mount("#/habit/h1", {
            ...empty,
            habits: [habit],
            log: { h1: { [day]: { value: 1 } } },
        });
        const squares = document.querySelectorAll(".heatmap-day");
        expect(
            accessibleName(squares[squares.length - 1] ?? must("main")),
        ).toMatch(/done/iu);
    });
});

describe("Accessibility engineer: chain editor", () => {
    it("gives each chain step's Move up button a distinct name", () => {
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
        const names = [...document.querySelectorAll("main button")]
            .filter((b) => b.textContent === "Move up")
            .map(accessibleName);
        expect(new Set(names).size).toBe(2);
    });
});

describe("Accessibility engineer: charts", () => {
    it("lets assistive tech read the numbers behind the 14-day chart", () => {
        mount("#/stats", {
            ...empty,
            habits: [habit],
            log: { h1: { [day]: { value: 1 } } },
        });
        const label = must(".bar-chart").getAttribute("aria-label") ?? "";
        const hasTable = document.querySelector("main table") !== null;
        expect(hasTable || /\d+ done/u.test(label)).toBe(true);
    });
});

describe("Accessibility engineer: dialogs", () => {
    it("names the delete confirmation dialog", () => {
        mount("#/habit/h1", { ...empty, habits: [habit] });
        click("Delete habit");
        const dialog = must("dialog");
        const named =
            dialog.hasAttribute("aria-labelledby") ||
            dialog.hasAttribute("aria-label");
        expect(named).toBe(true);
    });

    it("names the amount dialog with its heading", () => {
        mount("#/today", { ...empty, habits: [countHabit] });
        click("0 / 1");
        expect(must("dialog").getAttribute("aria-labelledby")).toBeTruthy();
    });
});

describe("Accessibility engineer: focus and navigation", () => {
    it("keeps focus on + after adding one", () => {
        mount("#/today", { ...empty, habits: [countHabit] });
        const plus = must<HTMLButtonElement>('[aria-label="Add one to Floss"]');
        plus.focus();
        plus.click();
        expect(document.activeElement?.getAttribute("aria-label")).toBe(
            "Add one to Floss",
        );
    });

    it("stays on the current screen when the skip link is used", () => {
        mount("#/stats");
        location.hash = "#mainContent";
        globalThis.dispatchEvent(new HashChangeEvent("hashchange"));
        expect(must("main h1").textContent).toBe("Stats");
    });

    it("names the screen in the page title", () => {
        document.title = "Oblomov";
        mount("#/stats");
        expect(document.title).toContain("Stats");
    });
});

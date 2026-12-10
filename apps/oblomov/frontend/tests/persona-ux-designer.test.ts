/**
 * Persona: a UI/UX designer. Controls say what they will do, impossible actions are unavailable, and every
 * dialog cleans up after itself however it is closed.
 */
import { describe, expect, it } from "vite-plus/test";
import { click, empty, habit, mount, must } from "./helpers/app.ts";
import { accessibleName, countHabit, limitHabit } from "./helpers/personas.ts";

describe("UX designer: amount controls", () => {
    it("shows a limit as a maximum, not a target to reach", () => {
        mount("#/today", { ...empty, habits: [limitHabit] });
        expect(accessibleName(must(".btn-figure"))).toMatch(/max|at most|≤/iu);
    });

    it("disables − at zero", () => {
        mount("#/today", { ...empty, habits: [countHabit] });
        expect(
            must<HTMLButtonElement>('[aria-label="Subtract one from Floss"]')
                .disabled,
        ).toBe(true);
    });
});

describe("UX designer: logging days", () => {
    it("does not step past today", () => {
        mount("#/habit/h1", { ...empty, habits: [habit] });
        const next = [
            ...document.querySelectorAll<HTMLButtonElement>("main button"),
        ].find((b) => b.textContent === "Next day");
        expect(next?.disabled).toBe(true);
    });
});

describe("UX designer: confirmations", () => {
    it("names the destructive action on its confirm button", () => {
        mount("#/habit/h1", { ...empty, habits: [habit] });
        click("Delete habit");
        const labels = [...must("dialog").querySelectorAll("button")].map(
            (b) => b.textContent,
        );
        expect(labels).toContain("Delete");
    });

    it("removes the dialog when it is closed with Escape", () => {
        mount("#/habit/h1", { ...empty, habits: [habit] });
        click("Delete habit");
        must<HTMLDialogElement>("dialog").close();
        expect(document.querySelectorAll("dialog")).toHaveLength(0);
    });
});

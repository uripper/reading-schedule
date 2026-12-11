/**
 * Persona: an accessibility researcher focused on low vision and cognitive load. Errors are visible where they
 * happen, dates read as words, and labels carry no symbols that need decoding.
 */
import { describe, expect, it } from "vite-plus/test";
import { click, empty, habit, mount, must } from "./helpers/app.ts";
import { buttonIn, countHabit, ISO_DAY } from "./helpers/personas.ts";

describe("Accessibility researcher: errors", () => {
    it("shows an invalid amount's error inside the dialog, on the field", () => {
        mount("#/today", { ...empty, habits: [countHabit] });
        click("0 / 1");
        const dialog = must<HTMLDialogElement>("dialog");
        const input = must<HTMLInputElement>("dialog input");
        input.value = "abc";
        buttonIn(dialog, "Add").click();
        expect(dialog.textContent).toContain("Enter a valid amount.");
        expect(input.getAttribute("aria-invalid")).toBe("true");
    });
});

describe("Accessibility researcher: dates", () => {
    it("says when a habit not due today is next due in words", () => {
        mount("#/today", {
            ...empty,
            habits: [{ ...habit, schedule: { type: "weekdays", days: [5] } }],
        });
        must<HTMLButtonElement>(".group-toggle").click();
        expect(must(".habit-group .list-row").textContent).not.toMatch(ISO_DAY);
    });

    it("names the day being logged in words", () => {
        mount("#/habit/h1", { ...empty, habits: [habit] });
        expect(must(".action-row span").textContent).not.toMatch(ISO_DAY);
    });
});

describe("Accessibility researcher: labels", () => {
    it("words troubleshooting choices without arrow symbols", () => {
        mount("#/habit/h1", {
            ...empty,
            habits: [{ ...habit, startDate: "2026-12-01" }],
        });
        const choices = [...must("main").querySelectorAll("button")]
            .map((b) => b.textContent)
            .filter((text) => text.startsWith("Forgot"));
        expect(choices).toHaveLength(1);
        expect(choices[0]).not.toContain("→");
    });
});

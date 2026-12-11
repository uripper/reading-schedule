/**
 * Persona: a newcomer choosing how often a habit repeats. Choices read as plain words, impossible numbers are
 * refused, and a repeat that would never come up is caught before saving.
 */
import { describe, expect, it } from "vite-plus/test";
import { mount, must } from "./helpers/app.ts";
import {
    control,
    hintFor,
    mainText,
    savedHabits,
    submitForm,
    typeInto,
} from "./helpers/newcomer.ts";

function openWithRepeat(value: string): void {
    mount("#/habit/edit");
    typeInto(control("Name"), "Floss");
    typeInto(control<HTMLSelectElement>("Repeat"), value);
}

describe("Newcomer: repeat choices", () => {
    it("words every choice without a math letter like N", () => {
        mount("#/habit/edit");
        const options = [...control<HTMLSelectElement>("Repeat").options].map(
            (option) => option.textContent,
        );
        for (const text of options) {
            expect(text).not.toMatch(/\bN\b/u);
        }
    });

    it("says that times a week can be any days", () => {
        openWithRepeat("weekly");
        expect(hintFor(control("Times each week"))).toMatch(/any day/iu);
    });

    it("names weeks of the month in words", () => {
        openWithRepeat("nth");
        const weeks = [
            ...control<HTMLSelectElement>("Week of month").options,
        ].map((option) => option.textContent);
        expect(weeks).toEqual(["First", "Second", "Third", "Fourth", "Last"]);
    });

    it("starts the week on Monday, like weekly goals do", () => {
        openWithRepeat("weekdays");
        const days = [...document.querySelectorAll("main .weekday-choice")].map(
            (label) => label.textContent.trim(),
        );
        expect(days[0]).toBe("Mon");
    });

    it("explains what the 31st means in shorter months", () => {
        openWithRepeat("dates");
        expect(hintFor(control("Days of the month"))).toMatch(/last day/iu);
    });

    it("explains what Start from counts from", () => {
        openWithRepeat("interval");
        expect(hintFor(control("Start from"))).toMatch(/first day|counted/iu);
    });
});

describe("Newcomer: repeat limits", () => {
    it.each([
        ["Times each week", "weekly"],
        ["Every how many days", "interval"],
        ["Times each month", "monthly"],
    ])("won't go below 1 for %s", (label, repeat) => {
        openWithRepeat(repeat);
        expect(control(label).min).toBe("1");
    });

    it("won't go above 7 times a week", () => {
        openWithRepeat("weekly");
        expect(control("Times each week").max).toBe("7");
    });

    it("won't go above 31 times a month", () => {
        openWithRepeat("monthly");
        expect(control("Times each month").max).toBe("31");
    });
});

describe("Newcomer: repeats that never come up", () => {
    it("refuses chosen weekdays with no day ticked", () => {
        openWithRepeat("weekdays");
        submitForm();
        expect(savedHabits()).toHaveLength(0);
        expect(must("main form").textContent).toMatch(
            /pick at least one day/iu,
        );
    });

    it("refuses month dates that are not dates", () => {
        openWithRepeat("dates");
        typeInto(control("Days of the month"), "32, soon");
        submitForm();
        expect(savedHabits()).toHaveLength(0);
        expect(mainText()).toMatch(/1 to 31/u);
    });

    it("refuses 8 times a week", () => {
        openWithRepeat("weekly");
        typeInto(control("Times each week"), "8");
        submitForm();
        expect(savedHabits()).toHaveLength(0);
    });
});

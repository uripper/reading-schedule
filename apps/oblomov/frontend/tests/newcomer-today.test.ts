/**
 * Persona: a newcomer opening Today. Nothing on it is an abbreviation, a symbol, or a hidden gesture they'd
 * have to guess.
 */
import { describe, expect, it } from "vite-plus/test";
import { day, empty, habit, mount, must } from "./helpers/app.ts";
import { hintFor, mainText } from "./helpers/newcomer.ts";
import { countHabit, timerHabit } from "./helpers/personas.ts";

const chips = (): string[] =>
    [...document.querySelectorAll("main .chip")].map(
        (chip) => chip.textContent,
    );

describe("Newcomer: an empty Today", () => {
    it("shows an example recipe so a first habit is easy to picture", () => {
        mount("#/today");
        expect(mainText()).toMatch(/After I .+, I will/u);
    });

    it("shows today's date", () => {
        mount("#/today");
        expect(mainText()).toMatch(/Dec(ember)? 10/u);
    });
});

describe("Newcomer: badges", () => {
    it("spells out the streak instead of 2d", () => {
        mount("#/today", {
            ...empty,
            habits: [{ ...habit, startDate: "2026-12-08" }],
            log: {
                h1: { "2026-12-08": { value: 1 }, "2026-12-09": { value: 1 } },
            },
        });
        expect(chips().join(" ")).not.toMatch(/\d+[dwm] streak/u);
        expect(chips().join(" ")).toMatch(/2 days?/u);
    });

    it("calls a reached stretch a stretch, not a level", () => {
        mount("#/today", {
            ...empty,
            habits: [
                {
                    ...habit,
                    levels: [
                        { label: "One tooth", target: 1 },
                        { label: "All teeth", target: 1 },
                    ],
                },
            ],
            log: { h1: { [day]: { value: 1, level: 1 } } },
        });
        // A finished group starts folded; open it to see the badges.
        must<HTMLButtonElement>(".group-toggle").click();
        expect(chips().length).toBeGreaterThan(0);
        expect(chips().join(" ")).not.toMatch(/Level/u);
    });

    it("lets the missed-days badge open the help it hints at", () => {
        mount("#/today", {
            ...empty,
            habits: [{ ...habit, startDate: "2026-12-01" }],
        });
        const badge = [...document.querySelectorAll("main .chip")].find(
            (chip) => chip.textContent.includes("Missed"),
        );
        const control = badge?.closest("a, button");
        expect(control?.textContent ?? "").toContain("Missed");
        expect(control?.className ?? "").not.toContain("btn-heading");
    });
});

describe("Newcomer: symbols and hidden gestures", () => {
    it("says what the diamond on an annoyance cue means", () => {
        mount("#/today", { ...empty, habits: [{ ...habit, pearl: true }] });
        expect(must(".habit-recipe").textContent).not.toContain("◆");
    });

    it("tells that tapping a habit's name opens its page", () => {
        mount("#/today", { ...empty, habits: [habit] });
        const name = must(".habit-card .btn-heading");
        expect(
            `${name.getAttribute("aria-label") ?? ""} ${hintFor(name)}`,
        ).toMatch(/open|details|history/iu);
    });

    it("tells that a timer's time can be tapped to type minutes", () => {
        mount("#/today", { ...empty, habits: [timerHabit("t", "Meditate")] });
        expect(must(".btn-figure").getAttribute("aria-label") ?? "").toMatch(
            /type|enter/iu,
        );
    });

    it("tells that a count can be tapped to type an amount", () => {
        mount("#/today", { ...empty, habits: [countHabit] });
        expect(hintFor(must(".btn-figure"))).toMatch(/type|enter/iu);
    });
});

describe("Newcomer: logging stretches on Today", () => {
    it("lets a check habit's stretch be ticked from Today once the tiny version is done", () => {
        mount("#/today", {
            ...empty,
            habits: [
                {
                    ...habit,
                    levels: [
                        { label: "One tooth", target: 1 },
                        { label: "All teeth", target: 1 },
                    ],
                },
            ],
        });
        expect(mainText()).not.toContain("All teeth");
        must<HTMLButtonElement>('button[data-key="level-h1-0"]').click();
        must<HTMLButtonElement>('button[data-key="level-h1-1"]').click();
        expect(
            must('button[data-key="level-h1-1"]').getAttribute("aria-pressed"),
        ).toBe("true");
    });
});

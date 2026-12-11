/**
 * The screen audit of Today, with one habit of every kind and real progress: what each persona saw
 * on the rendered screen that the earlier tests never asked about.
 */
import { afterEach, describe, expect, it } from "vite-plus/test";
import { day, empty, habit, must } from "./helpers/app.ts";
import {
    breathing,
    cardFor,
    coffee,
    flossing,
    math,
    meditating,
    pushUps,
} from "./helpers/audit.ts";
import { MS_PER_MINUTE, mountWith } from "./helpers/personas.ts";

afterEach(() => {
    document.body.innerHTML = "";
});

describe("Tiny Habits coach: the recipe reads as a sentence", () => {
    it("reads an annoyance cue as When, not After I", () => {
        mountWith("#/today", { habits: [breathing] });
        expect(cardFor("Breathe").textContent).toContain(
            "When my phone buzzes, I will take one slow breath.",
        );
    });

    it("doesn't tag an annoyance cue with a chip the recipe already explains", () => {
        mountWith("#/today", { habits: [breathing] });
        expect(cardFor("Breathe").textContent).not.toMatch(/annoyance/iu);
    });
});

describe("Harsh user: a one-step habit says what to do", () => {
    it("shows its tiny version as a button with words, not a bare checkbox", () => {
        mountWith("#/today", { habits: [breathing], log: {} });
        const card = cardFor("Breathe");
        expect(card.querySelector('input[type="checkbox"]')).toBeNull();
        // The recipe already says "take one slow breath", so the button says Done.
        const toggle = [...card.querySelectorAll("button")].find(
            (button) => button.textContent === "Done",
        );
        expect(toggle?.getAttribute("aria-pressed")).toBe("false");
        toggle?.click();
        const ticked = cardFor("Breathe").querySelector<HTMLButtonElement>(
            'button[data-key="level-breathe-0"]',
        );
        expect(ticked?.getAttribute("aria-pressed")).toBe("true");
        expect(ticked?.textContent).toBe("Undo");
        expect(
            cardFor("Breathe").querySelector(".done-mark")?.textContent,
        ).toBe("Done");
    });
});

const sameAsName = {
    ...breathing,
    id: "sql",
    name: "Read an SQL query",
    pearl: false,
    anchor: "",
    levels: [{ label: "read an SQL query ", target: 1 }],
};

describe("Copy editor: no repeated action", () => {
    it("doesn't repeat the habit's name on its button", () => {
        mountWith("#/today", { habits: [sameAsName], log: {} });
        const words = [
            ...cardFor("Read an SQL query").querySelectorAll("button"),
        ].map((button) => button.textContent.trim().toLowerCase());
        expect(
            words.filter((text) => text === "read an sql query"),
        ).toHaveLength(1);
        expect(must('button[data-key="level-sql-0"]').textContent).toBe("Done");
    });

    it("doesn't repeat the tiny version the recipe already states", () => {
        mountWith("#/today", { habits: [flossing] });
        expect(
            cardFor("Floss").textContent.match(/floss one tooth/giu),
        ).toHaveLength(1);
        expect(must('button[data-key="level-floss-0"]').textContent).toBe(
            "Done",
        );
    });
});

describe("Copy editor: completed actions", () => {
    it("keeps Done beside the name on a finished card", () => {
        mountWith("#/today", { habits: [flossing] });
        must<HTMLButtonElement>('button[data-key="level-floss-0"]').click();
        expect(cardFor("Floss").textContent.match(/Done/gu)).toHaveLength(1);
        expect(cardFor("Floss").querySelector(".done-mark")?.textContent).toBe(
            "Done",
        );
        expect(must('button[data-key="level-floss-0"]').textContent).toBe(
            "Undo",
        );
    });

    it("keeps Done beside the name after a named stretch", () => {
        mountWith("#/today", { habits: [flossing] });
        must<HTMLButtonElement>('button[data-key="level-floss-0"]').click();
        must<HTMLButtonElement>('button[data-key="level-floss-1"]').click();
        expect(cardFor("Floss").querySelector(".done-mark")?.textContent).toBe(
            "Done",
        );
        expect(must('button[data-key="level-floss-1"]').textContent).toContain(
            "Floss all teeth",
        );
    });

    it("still names the habit to a screen reader", () => {
        mountWith("#/today", { habits: [sameAsName], log: {} });
        expect(must('[role="group"]').getAttribute("aria-label")).toBe(
            "Read an SQL query",
        );
    });
});

const shownLevels = (name: string): string[] =>
    [...cardFor(name).querySelectorAll(".stretch-toggle")].map(
        (toggle) => toggle.textContent,
    );

describe("Tiny Habits coach: check levels", () => {
    it("shows only the tiny version until it is done", () => {
        mountWith("#/today", { habits: [flossing] });
        expect(shownLevels("Floss")).toEqual(["Done"]);
    });

    it("offers the next stretch once the tiny version is done", () => {
        mountWith("#/today", { habits: [flossing] });
        must<HTMLButtonElement>('button[data-key="level-floss-0"]').click();
        expect(shownLevels("Floss")).toEqual(["Undo", "Floss all teeth"]);
    });

    it("shows a mixed habit's amount only once its ticked levels are done", () => {
        mountWith("#/today", { habits: [math] });
        const card = (): HTMLElement => cardFor("Look at a math problem");
        expect(shownLevels("Look at a math problem")).toEqual(["Done"]);
        expect(card().querySelector(".stepper")).toBeNull();
        must<HTMLButtonElement>('button[data-key="level-math-0"]').click();
        must<HTMLButtonElement>('button[data-key="level-math-1"]').click();
        expect(shownLevels("Look at a math problem")).toEqual(["Solve it"]);
        expect(card().querySelector(".stepper")?.textContent).toContain(
            "0 / 5",
        );
    });
});

describe("Tiny Habits coach: measured stretches", () => {
    it("aims a count at the next stretch's target", () => {
        mountWith("#/today", {
            habits: [pushUps],
            log: { push: { [day]: { value: 12 } } },
        });
        must<HTMLButtonElement>(".group-toggle").click();
        expect(
            cardFor("Push-ups").querySelector(".stepper")?.textContent,
        ).toContain("12 / 25");
    });

    it("aims a timer at the next stretch's minutes, a running one included", () => {
        mountWith("#/today", {
            habits: [meditating],
            timers: { med: Date.now() - 2 * MS_PER_MINUTE },
        });
        expect(
            cardFor("Meditate").querySelector(".btn-figure")?.textContent,
        ).toMatch(/\/ 5 min/u);
    });
});

describe("Tiny Habits coach: progress copy", () => {
    it("says nothing about what is reached or next in words", () => {
        mountWith("#/today", {
            habits: [pushUps, meditating, coffee],
            log: {
                push: { [day]: { value: 12 } },
                med: { [day]: { value: 3 } },
                coffee: { [day]: { value: 3 } },
            },
        });
        for (const name of ["Push-ups", "Meditate", "Coffee"]) {
            expect(cardFor(name).textContent).not.toMatch(/Reached|Next|over/u);
        }
    });
});

describe("Accessibility researcher: state in words, not only color", () => {
    it("says a finished habit is done", () => {
        mountWith("#/today", {
            habits: [habit],
            log: { h1: { [day]: { value: 1 } } },
        });
        must<HTMLButtonElement>(".group-toggle").click();
        expect(must(".habit-card").textContent).toContain("Done");
    });

    it("makes the habit's name the card's heading", () => {
        mountWith("#/today", { habits: [habit] });
        expect(must(".habit-card h3").textContent).toBe("Floss");
    });

    it("shows a running timer's time in the timer bar", () => {
        mountWith("#/today", {
            habits: [meditating],
            timers: { med: Date.now() - 2 * MS_PER_MINUTE },
        });
        expect(must(".timer-bar").textContent).toMatch(/\d+:\d\d/u);
    });
});

describe("Accessibility researcher: chain steps", () => {
    it("marks chain steps without typed glyphs", () => {
        mountWith("#/today", {
            habits: [habit],
            chains: [
                {
                    id: "c",
                    name: "Morning",
                    steps: [{ id: "s", type: "note", text: "Make coffee" }],
                },
            ],
        });
        expect(must("main").textContent).not.toMatch(/[○✓]/u);
    });
});

const morning = {
    habits: [habit],
    chains: [
        {
            id: "c",
            name: "Morning",
            steps: [
                { id: "s", type: "note" as const, text: "Make coffee" },
                { id: "t", type: "habit" as const, habitId: "h1" },
            ],
        },
    ],
};

describe("UI designer: group headings", () => {
    it("gives a chain the same folding heading and count as other groups", () => {
        mountWith("#/today", morning);
        const toggles = [...document.querySelectorAll(".group-toggle")].map(
            (toggle) => toggle.textContent,
        );
        expect(toggles.join(" ")).toMatch(/Morning 0\/2/u);
    });

    it("folds Not today with the same heading as other groups", () => {
        mountWith("#/today", {
            habits: [{ ...habit, schedule: { type: "weekdays", days: [0] } }],
        });
        const toggles = [...document.querySelectorAll(".group-toggle")].map(
            (toggle) => toggle.textContent,
        );
        expect(toggles.join(" ")).toContain("Not today");
    });
});

describe("UI designer: empty and missed groups", () => {
    it("hides progress while there is nothing to do", () => {
        mountWith("#/today", empty);
        expect(document.querySelector("main progress")).toBeNull();
        expect(must("main").textContent).not.toContain("0/0");
    });

    it("asks for help on a missed habit without a question in a chip", () => {
        mountWith("#/today", {
            habits: [{ ...habit, startDate: "2026-12-01" }],
            log: { h1: { "2026-12-07": { value: 1 } } },
        });
        const chips = [...document.querySelectorAll(".chip")].map(
            (c) => c.textContent,
        );
        expect(chips.join(" ")).toMatch(/Missed/u);
        expect(chips.join(" ")).not.toContain("?");
    });
});

describe("Harsh user: typing an amount", () => {
    it("says which habit, its unit, and the amount so far", () => {
        mountWith("#/today", {
            habits: [pushUps],
            log: { push: { [day]: { value: 12 } } },
        });
        must<HTMLButtonElement>(".group-toggle").click();
        must<HTMLButtonElement>(".btn-figure").click();
        const dialog = must("dialog").textContent;
        expect(dialog).toContain("Push-ups");
        expect(dialog).toMatch(/12 push-ups/u);
    });
});

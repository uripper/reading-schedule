/**
 * A copy editor's and a visual designer's pass: short words, no clutter, one square per color, and nothing
 * that a glyph or a repeated sentence has to explain. See "UI Copy" in the root AGENTS.md.
 */
import type { Backup } from "@oblomov/domain/backup";
import type { Habit } from "@oblomov/domain/types";
import { afterEach, describe, expect, it } from "vite-plus/test";
import { day, empty, habit, mount, must } from "./helpers/app.ts";
import { hintFor, mainText } from "./helpers/newcomer.ts";

const MAX_SENTENCE_WORDS = 15;
const MAX_HINT_WORDS = 8;
const MAX_FORM_HINTS = 4;

const drawing: Habit = {
    ...habit,
    id: "draw",
    name: "Draw a box",
    levels: [
        { label: "Draw a box", target: 1 },
        { label: "Draw an object", target: 1 },
        { label: "Draw a few objects", target: 1 },
    ],
};
const planned: Backup = {
    ...empty,
    habits: [habit],
    aspirations: [
        {
            id: "goal",
            text: "Sleep better",
            behaviors: [
                {
                    id: "b1",
                    text: "Floss",
                    impact: "low",
                    ease: "easy",
                    habitId: "h1",
                },
                { id: "b2", text: "Read in bed", impact: null, ease: null },
            ],
        },
    ],
};

const visible = (element: Element): boolean =>
    !element.closest("[hidden]") && !element.closest(".visually-hidden");

/** Every piece of on-screen text the app wrote: own text of each element, plus placeholders. */
function screenWords(): string[] {
    const texts = [...document.querySelectorAll("main *")]
        .filter(visible)
        .map((element) =>
            [...element.childNodes]
                .filter((node) => node.nodeType === Node.TEXT_NODE)
                .map((node) => node.textContent)
                .join("")
                .trim(),
        );
    const placeholders = [
        ...document.querySelectorAll<HTMLInputElement>("main [placeholder]"),
    ].map((input) => input.placeholder);
    return [...texts, ...placeholders].filter(Boolean);
}

const sentences = (text: string): string[] =>
    text.split(/(?<=[.?])\s+/u).filter(Boolean);
const words = (text: string): number =>
    text.split(/\s+/u).filter(Boolean).length;

const SCREENS: [string, () => void][] = [
    ["the new habit form", () => mount("#/habit/edit")],
    ["an empty Today", () => mount("#/today")],
    ["Today", () => mount("#/today", { ...empty, habits: [habit, drawing] })],
    [
        "a habit page",
        () => mount("#/habit/draw", { ...empty, habits: [drawing] }),
    ],
    [
        "Plan",
        () => {
            mount("#/plan", planned);
            [...document.querySelectorAll<HTMLButtonElement>("main button")]
                .find((b) => b.textContent.includes("Read in bed"))
                ?.click();
        },
    ],
    ["Stats", () => mount("#/stats", { ...empty, habits: [habit] })],
    ["a chain", () => mount("#/chain/new", { ...empty, habits: [habit] })],
];

afterEach(() => {
    document.body.innerHTML = "";
});

describe("Copy editor: short words on every screen", () => {
    it.each(SCREENS)(
        `keeps every sentence on %s to ${MAX_SENTENCE_WORDS} words`,
        (_, open) => {
            open();
            const long = screenWords()
                .flatMap(sentences)
                .filter((sentence) => words(sentence) > MAX_SENTENCE_WORDS);
            expect(long).toEqual([]);
        },
    );

    it.each(SCREENS)(
        `keeps every hint on %s to ${MAX_HINT_WORDS} words`,
        (_, open) => {
            open();
            const hints = [
                ...document.querySelectorAll("main [aria-describedby]"),
            ]
                .filter(visible)
                .map(hintFor)
                .filter((hint) => words(hint) > MAX_HINT_WORDS);
            expect(hints).toEqual([]);
        },
    );

    it.each(SCREENS)(
        "uses no exclamation marks or em dashes on %s",
        (_, open) => {
            open();
            expect(screenWords().join(" ")).not.toMatch(/[!—]/u);
        },
    );

    it("explains only the hard parts of the habit form", () => {
        mount("#/habit/edit");
        const hints = [...document.querySelectorAll("main .field-hint")].filter(
            visible,
        );
        expect(hints.length).toBeLessThanOrEqual(MAX_FORM_HINTS);
    });

    it("says what a cue is only once", () => {
        mount("#/habit/edit");
        expect(mainText().match(/already do/giu)?.length ?? 0).toBe(1);
    });
});

describe("Visual designer: the habit form", () => {
    it("shows one square per color, with the color on the choice itself", () => {
        mount("#/habit/edit");
        const choices = [
            ...document.querySelectorAll<HTMLInputElement>(
                'input[name="color"]',
            ),
        ];
        expect(choices.length).toBeGreaterThan(0);
        for (const choice of choices) {
            expect(choice.closest("label")?.children.length).toBe(1);
            expect(choice.getAttribute("style") ?? "").toContain(choice.value);
        }
    });

    it("offers only the listed colors, even for an old custom color", () => {
        mount("#/habit/edit?id=h1", {
            ...empty,
            habits: [{ ...habit, color: "#00ff00" }],
        });
        const values = [
            ...document.querySelectorAll<HTMLInputElement>(
                'input[name="color"]',
            ),
        ].map((input) => input.value);
        expect(values).not.toContain("#00ff00");
    });

    it("shows the next due day with the repeat it comes from", () => {
        mount("#/habit/edit");
        expect(must(".next-due").closest(".repeat-fields")).not.toBeNull();
    });
});

describe("Visual designer: Today", () => {
    const finishedLog = { [day]: { value: 1, level: 1 } };

    it("shows the fold state with an icon, not a typed caret", () => {
        mount("#/today", { ...empty, habits: [habit] });
        const toggle = must(".group-toggle");
        expect(toggle.textContent).not.toMatch(/[\^⌃⌄]/u);
        expect(toggle.querySelector(".icon")).not.toBeNull();
    });

    it("puts the date and the day's progress on one line", () => {
        mount("#/today", { ...empty, habits: [habit] });
        expect(
            must("main .page-heading").nextElementSibling?.textContent,
        ).toMatch(/December 10.*done/u);
    });

    it("makes each stretch look like a button, not loose words", () => {
        mount("#/today", {
            ...empty,
            habits: [drawing],
            log: { draw: finishedLog },
        });
        must<HTMLButtonElement>(".group-toggle").click();
        const toggles = [...document.querySelectorAll(".stretch-toggle")];
        expect(toggles.length).toBe(2);
        for (const toggle of toggles) {
            expect(toggle.classList.contains("btn-quiet")).toBe(false);
        }
    });

    it("marks a ticked stretch with a check you can see", () => {
        mount("#/today", {
            ...empty,
            habits: [drawing],
            log: { draw: finishedLog },
        });
        must<HTMLButtonElement>(".group-toggle").click();
        const [reached, next] = document.querySelectorAll(".stretch-toggle");
        expect(reached?.querySelector(".icon-check")).not.toBeNull();
        expect(next?.querySelector(".icon-check")).toBeNull();
    });

    it("doesn't repeat the ticked stretch in a numbered badge", () => {
        mount("#/today", {
            ...empty,
            habits: [drawing],
            log: { draw: finishedLog },
        });
        must<HTMLButtonElement>(".group-toggle").click();
        const chips = [...document.querySelectorAll(".chip")].map(
            (c) => c.textContent,
        );
        expect(chips.join(" ")).not.toMatch(/Stretch \d/u);
    });

    it("doesn't color a finished card with an unlisted color", () => {
        mount("#/today", {
            ...empty,
            habits: [{ ...habit, color: "#00ff00" }],
            log: { h1: { [day]: { value: 1 } } },
        });
        must<HTMLButtonElement>(".group-toggle").click();
        expect(
            must<HTMLElement>(".habit-card").style.getPropertyValue(
                "--habit-color",
            ),
        ).toBe("");
    });
});

describe("Visual designer: Plan", () => {
    it("says a behavior has a habit in words, not a check mark", () => {
        mount("#/plan", planned);
        expect(mainText()).not.toContain("✓");
        const floss = [...document.querySelectorAll("main button")].find((b) =>
            b.textContent.includes("Floss"),
        );
        expect(floss?.textContent).toMatch(/habit/iu);
    });

    it("labels each corner with its rating and nothing else", () => {
        mount("#/plan", planned);
        expect(must(".focus-recommended h3").textContent).toBe(
            "Big impact · easy",
        );
        expect(
            must(".focus-recommended").querySelector(".field-hint"),
        ).toBeNull();
    });

    it("asks impact and ease as two questions over their buttons", () => {
        mount("#/plan", planned);
        [...document.querySelectorAll<HTMLButtonElement>("main button")]
            .find((b) => b.textContent.includes("Read in bed"))
            ?.click();
        const questions = [
            ...document.querySelectorAll(".plan-selection [role=group]"),
        ].map(
            (group) =>
                document.getElementById(
                    group.getAttribute("aria-labelledby") ?? "",
                )?.textContent ?? "",
        );
        expect(questions).toHaveLength(2);
        for (const question of questions) {
            expect(question).toMatch(/\?$/u);
        }
    });
});

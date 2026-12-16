/** The screen audit of a habit's page, Stats, and Chains. */
import { afterEach, describe, expect, it } from "vite-plus/test";
import { day, empty, habit, mount, must } from "./helpers/app.ts";
import { meditating } from "./helpers/audit.ts";

afterEach(() => {
    document.body.innerHTML = "";
});

const morning = {
    ...empty,
    habits: [habit, { ...meditating, anchor: "" }],
    chains: [
        {
            id: "c",
            name: "Morning",
            steps: [
                { id: "s", type: "note" as const, text: "Make coffee" },
                { id: "t", type: "habit" as const, habitId: "med" },
                { id: "u", type: "habit" as const, habitId: "h1" },
            ],
        },
    ],
};

describe("Statistician: a habit's history", () => {
    it("starts the history on the day the habit started", () => {
        mount("#/habit/h1", {
            ...empty,
            habits: [{ ...habit, startDate: day }],
        });
        expect(
            document.querySelectorAll(".heatmap-day").length,
        ).toBeLessThanOrEqual(7);
    });

    it("shows each level's target for a measured habit", () => {
        mount("#/habit/med", { ...empty, habits: [meditating] });
        const levels = [...document.querySelectorAll("main .list-row")].map(
            (row) => row.textContent,
        );
        expect(levels.join(" ")).toMatch(/1 min.*5 min.*15 min/u);
    });

    it("puts each stat's number apart from its label", () => {
        mount("#/habit/h1", { ...empty, habits: [habit] });
        const tiles = [...document.querySelectorAll(".stat-grid .stat-tile")];
        expect(tiles).toHaveLength(3);
        for (const tile of tiles) {
            expect(tile.querySelector("strong")?.textContent).toMatch(/\d/u);
        }
    });
});

describe("Domain architect: one word per concept", () => {
    it("calls the After I part the cue everywhere, never the anchor", () => {
        mount("#/habit/h1", {
            ...empty,
            habits: [{ ...habit, startDate: "2026-12-01" }],
            log: { h1: { "2026-12-07": { value: 1 } } },
        });
        expect(must("main").textContent).not.toMatch(/anchor/iu);
    });
});

describe("UI designer: buttons look like what they do", () => {
    it("makes Skip a button, not loose text", () => {
        mount("#/habit/h1", { ...empty, habits: [habit] });
        const skip = [...document.querySelectorAll("main button")].find(
            (button) => button.textContent === "Skip",
        );
        expect(skip?.classList.contains("btn-quiet")).toBe(false);
    });
});

describe("Statistician: Stats", () => {
    it("names the habit with the best streak", () => {
        mount("#/stats", {
            ...empty,
            habits: [habit],
            log: { h1: { [day]: { value: 1 }, "2026-12-09": { value: 1 } } },
        });
        expect(must(".stat-tile").textContent).toContain("Floss");
    });

    it("drops the habit count, which says nothing about progress", () => {
        mount("#/stats", { ...empty, habits: [habit] });
        expect(must(".stat-grid").textContent).not.toMatch(/Habits/u);
    });

    it("labels chart days with their date, not an ambiguous letter", () => {
        mount("#/stats", { ...empty, habits: [habit] });
        const days = [...document.querySelectorAll(".bar-label")].map(
            (label) => label.textContent,
        );
        expect(days.at(-1)).toBe("10");
        expect(days.at(-2)).toBe("9");
    });

    it("hides the browser's file picker behind a Restore button", () => {
        mount("#/stats", { ...empty, habits: [habit] });
        expect(
            must('input[type="file"]').classList.contains("visually-hidden"),
        ).toBe(true);
    });
});

describe("Tiny Habits coach: Chains", () => {
    it("lists a chain's steps, not just how many", () => {
        mount("#/chains", morning);
        expect(must("main .list-row").textContent).toContain("Make coffee");
    });

    it("shows the recipe each step makes in the editor", () => {
        mount("#/chain/c", morning);
        expect(must("main").textContent).toContain(
            "After I make coffee, I will sit for a minute.",
        );
    });

    it("numbers the steps in order", () => {
        mount("#/chain/c", morning);
        expect(document.querySelectorAll("main ol > li")).toHaveLength(3);
    });
});

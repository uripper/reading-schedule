import { describe, expect, it } from "vite-plus/test";
import { afterI, anchorFor, recipe, recipeOf } from "../src/chain.ts";
import type { Chain } from "../src/types.ts";
import { makeHabit } from "./fixtures.ts";

const floss = makeHabit({ id: "floss", name: "Floss" });
const pushups = makeHabit({
    id: "push",
    name: "Push-ups",
    levels: [{ label: "Do 2 push-ups", target: 1 }],
});
const chain: Chain = {
    id: "c",
    name: "Morning",
    steps: [
        { id: "s1", type: "note", text: "Brush teeth" },
        { id: "s2", type: "habit", habitId: "floss" },
        { id: "s3", type: "habit", habitId: "push" },
    ],
};

describe("anchorFor", () => {
    it("uses the previous step in a chain", () => {
        expect(anchorFor(floss, [chain], [floss, pushups])).toBe("Brush teeth");
        expect(anchorFor(pushups, [chain], [floss, pushups])).toBe("Floss");
    });

    it("falls back to the habit's own anchor", () => {
        const h = makeHabit({ id: "x", anchor: "Pour coffee" });
        expect(anchorFor(h, [chain], [h])).toBe("Pour coffee");
    });
});

describe("recipe", () => {
    it("builds the Tiny Habits recipe from anchor and tiny level", () => {
        expect(recipe("Floss", "Do 2 push-ups")).toBe(
            "After I floss, I will do 2 push-ups.",
        );
        expect(recipe("", "Do 2 push-ups")).toBe("");
    });
});

describe("afterI", () => {
    it("reads the anchor in the first person and keeps names capitalized", () => {
        expect(afterI("Brush my teeth")).toBe("After I brush my teeth");
        expect(afterI("Call Mom")).toBe("After I call Mom");
        expect(afterI("")).toBe("");
    });
});

describe("recipeOf", () => {
    const breathe = makeHabit({
        id: "breathe",
        anchor: "my phone buzzes",
        pearl: true,
        levels: [{ label: "Take one slow breath", target: 1 }],
    });

    it("reads an annoyance cue as When", () => {
        expect(recipeOf(breathe, [], [breathe])).toBe(
            "When my phone buzzes, I will take one slow breath.",
        );
    });

    it("doesn't double a typed When", () => {
        expect(
            recipeOf(
                { ...breathe, anchor: "When my phone buzzes" },
                [],
                [breathe],
            ),
        ).toBe("When my phone buzzes, I will take one slow breath.");
    });

    it("uses the step before it in a chain, which is something the user does", () => {
        const morning: Chain = {
            id: "c",
            name: "Morning",
            steps: [
                { id: "s", type: "note", text: "Make coffee" },
                { id: "t", type: "habit", habitId: breathe.id },
            ],
        };
        expect(recipeOf(breathe, [morning], [breathe])).toBe(
            "After I make coffee, I will take one slow breath.",
        );
    });
});

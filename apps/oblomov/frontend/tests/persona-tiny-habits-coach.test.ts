/**
 * Persona: a Tiny Habits coach, on screen. A chained habit's cue is the step before it, wherever its recipe shows.
 */
import { describe, expect, it } from "vite-plus/test";
import { empty, habit, mount, must } from "./helpers/app.ts";

describe("Tiny Habits coach: chained habits on Today", () => {
    it("uses the step before the habit as its anchor", () => {
        mount("#/today", {
            ...empty,
            habits: [habit],
            chains: [
                {
                    id: "c",
                    name: "Morning",
                    steps: [
                        { id: "a", type: "note", text: "Make coffee" },
                        { id: "b", type: "habit", habitId: "h1" },
                    ],
                },
            ],
        });
        expect(must(".habit-recipe").textContent).toContain(
            "After I make coffee",
        );
    });
});

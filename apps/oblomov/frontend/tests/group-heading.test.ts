import { describe, expect, it } from "vite-plus/test";
import { empty, habit, mount, must } from "./helpers/app.ts";

const goal = {
    id: "goal",
    text: "Learn French",
    behaviors: [
        {
            id: "behavior",
            text: "Read",
            impact: "high" as const,
            ease: "easy" as const,
            habitId: habit.id,
        },
    ],
};

describe("Today group headings", () => {
    it("separates the plan name, progress, and disclosure without losing the fold control", () => {
        mount("#/today", { ...empty, habits: [habit], aspirations: [goal] });
        const toggle = must<HTMLButtonElement>(".group-toggle");
        expect(toggle.querySelector(".group-title")?.textContent).toContain(
            "Learn French",
        );
        expect(toggle.querySelector(".group-progress")?.textContent).toBe(
            "0/1",
        );
        expect(
            toggle.querySelector(".group-disclosure[aria-hidden='true']"),
        ).not.toBeNull();
        expect(toggle.getAttribute("aria-expanded")).toBe("true");
        toggle.click();
        expect(must(".group-toggle").getAttribute("aria-expanded")).toBe(
            "false",
        );
    });
});

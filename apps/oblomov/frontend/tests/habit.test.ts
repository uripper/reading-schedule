import { describe, expect, it } from "vite-plus/test";
import { click, habit, mount } from "./helpers/app.ts";

describe("Habit page", () => {
    it("logs an earlier day and rehearses", () => {
        mount("#/habit/h1", {
            habits: [habit],
            log: {},
            chains: [],
            aspirations: [],
            doneSteps: {},
        });
        click("Previous day");
        document
            .querySelector<HTMLInputElement>(
                'main input[aria-label="Done: Floss"]',
            )
            ?.click();
        expect(
            JSON.parse(localStorage.getItem("oblomov") ?? "{}").log.h1[
                "2026-12-09"
            ].value,
        ).toBe(1);
        click("Rehearse");
        expect(
            JSON.parse(localStorage.getItem("oblomov") ?? "{}").habits[0]
                .rehearsals,
        ).toBe(1);
    });
});

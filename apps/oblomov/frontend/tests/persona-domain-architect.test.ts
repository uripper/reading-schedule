/**
 * Persona: a domain-driven design architect, on screen. Screens call the domain's rules instead of re-deriving
 * them, and one module owns saved data.
 */
import { describe, expect, it } from "vite-plus/test";
import { mountApp } from "../src/app.ts";
import { day, empty, habit, mount, must } from "./helpers/app.ts";

describe("Domain architect: one owner per rule", () => {
    it("shows the same recipe on Today and on the habit page", () => {
        mount("#/today", { ...empty, habits: [habit] });
        const onToday = must(".habit-recipe").textContent;
        mount("#/habit/h1", { ...empty, habits: [habit] });
        expect(must("main").textContent).toContain(onToday);
    });

    it("reports unreadable saved data with saved-state's actionable message", () => {
        localStorage.clear();
        localStorage.setItem("oblomov", "{");
        document.body.innerHTML =
            '<header id="appHeader"></header><main id="mainContent"></main><nav id="mobileNav"></nav><p id="status"></p>';
        expect(() =>
            mountApp({
                root: document,
                storage: localStorage,
                today: () => day,
                newId: () => "id",
            }),
        ).toThrow(/Saved data/u);
    });
});

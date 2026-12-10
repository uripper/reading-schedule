import { beforeEach, describe, expect, it } from "vite-plus/test";
import { mountApp } from "../src/app.ts";

describe("Oblomov navigation", () => {
    beforeEach(() => {
        localStorage.clear();
        document.body.innerHTML =
            '<header id="appHeader"></header><main id="mainContent"></main><nav id="mobileNav"></nav>';
        location.hash = "#/today";
    });

    it("opens every main screen from the same navigation", () => {
        mountApp({
            root: document,
            storage: localStorage,
            today: () => "2026-12-10",
            newId: () => "new",
        });
        for (const tab of ["Today", "Chains", "Stats", "Plan", "Account"]) {
            const link = [...document.querySelectorAll("#appHeader a")].find(
                (a) => a.textContent === tab,
            );
            expect(link).toBeDefined();
            link?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
            expect(document.querySelector("main h1")?.textContent).toBe(tab);
        }
    });
});

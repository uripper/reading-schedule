import { describe, expect, it } from "vite-plus/test";
import { habit, mount } from "./helpers/app.ts";

describe("Stats", () => {
    it("shows history and exports actions", () => {
        mount("#/stats", {
            habits: [habit],
            log: {},
            chains: [],
            aspirations: [],
            doneSteps: {},
        });
        expect(document.querySelectorAll(".bar-day")).toHaveLength(14);
        expect(document.querySelector("main")?.textContent).toContain(
            "Export CSV",
        );
        expect(document.querySelector("main")?.textContent).toContain("Floss");
    });
});

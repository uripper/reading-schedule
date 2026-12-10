import { describe, expect, it } from "vite-plus/test";
import { click, mount } from "./helpers/app.ts";

describe("Chains", () => {
    it("keeps a new chain's steps while adding more steps", () => {
        mount("#/chains");
        click("Add a chain");
        const name =
            document.querySelector<HTMLInputElement>('input[name="name"]');
        if (name) {
            name.value = "Morning";
        }
        const note =
            document.querySelector<HTMLInputElement>('input[name="note"]');
        if (note) {
            note.value = "Make coffee";
        }
        click("Add note step");
        expect(document.querySelector("main")?.textContent).toContain(
            "Make coffee",
        );
        expect(
            document.querySelector<HTMLInputElement>('input[name="name"]')
                ?.value,
        ).toBe("Morning");
    });

    it("opens the chain editor and saves its name", () => {
        mount("#/chains");
        click("Add a chain");
        const name =
            document.querySelector<HTMLInputElement>('input[name="name"]');
        if (name) {
            name.value = "Morning";
        }
        click("Save");
        expect(
            JSON.parse(localStorage.getItem("oblomov") ?? "{}").chains[0].name,
        ).toBe("Morning");
    });
});

import { describe, expect, it } from "vite-plus/test";
import { mount, must } from "./helpers/app.ts";

describe("Habit form", () => {
    it("saves a named habit with a tiny version", () => {
        mount("#/habit/edit");
        const name =
            document.querySelector<HTMLInputElement>('input[name="name"]');
        const tiny = document.querySelector<HTMLInputElement>(
            'input[name="level-0"]',
        );
        if (name) {
            name.value = "Read";
        }
        if (tiny) {
            tiny.value = "Open a book";
        }
        document.querySelector<HTMLFormElement>("main form")?.requestSubmit();
        expect(
            JSON.parse(localStorage.getItem("oblomov") ?? "{}").habits[0].name,
        ).toBe("Read");
        expect(document.querySelector("main h1")?.textContent).toBe("Read");
    });

    it("shows only fields for the chosen repeat and remembers values while switching", () => {
        mount("#/habit/edit");
        const repeat = must<HTMLSelectElement>('select[name="repeat"]');
        const amount = must<HTMLInputElement>(
            'input[name="repeatAmount-weekly"]',
        );
        const group = must<HTMLElement>('[data-repeat-for="weekly"]');
        expect(group.hidden).toBe(true);
        repeat.value = "weekly";
        repeat.dispatchEvent(new Event("change"));
        expect(group.hidden).toBe(false);
        amount.value = "3";
        repeat.value = "weekdays";
        repeat.dispatchEvent(new Event("change"));
        expect(group.hidden).toBe(true);
        repeat.value = "weekly";
        repeat.dispatchEvent(new Event("change"));
        expect(amount.value).toBe("3");
    });
});

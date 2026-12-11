/**
 * Persona: a newcomer filling in the habit form for the first time. Every field says what it's for with an
 * example, the recipe builds itself as they type, and mistakes are pointed out where they are.
 */
import { describe, expect, it } from "vite-plus/test";
import { empty, habit, mount, must } from "./helpers/app.ts";
import {
    control,
    hasField,
    hintFor,
    labels,
    mainText,
    ownText,
    savedHabits,
    submitForm,
    typeInto,
} from "./helpers/newcomer.ts";

const openForm = (): void => mount("#/habit/edit");

describe("Newcomer: the tiny version follows the name", () => {
    it("fills the tiny version from the name", () => {
        openForm();
        typeInto(control("Name"), "Floss");
        expect(control("Tiny version").value).toBe("Floss");
    });

    it("stops following once the tiny version is changed", () => {
        openForm();
        typeInto(control("Name"), "Floss");
        typeInto(control("Tiny version"), "Floss one tooth");
        typeInto(control("Name"), "Floss daily");
        expect(control("Tiny version").value).toBe("Floss one tooth");
    });

    it("saves with the name as the tiny version when it was never touched", () => {
        openForm();
        typeInto(control("Name"), "Floss");
        submitForm();
        expect(savedHabits()[0]?.levels[0]?.label).toBe("Floss");
    });
});

describe("Newcomer: examples in every box", () => {
    it.each(["Name", "Tiny version", "After I", "Celebrate with"])(
        "shows an example in %s",
        (label) => {
            openForm();
            expect(control(label).placeholder).not.toBe("");
        },
    );

    it("starts with the cursor in Name", () => {
        openForm();
        expect(document.activeElement).toBe(control("Name"));
    });
});

describe("Newcomer: the recipe", () => {
    it("asks for the cue before the tiny version, in recipe order", () => {
        openForm();
        const order = labels().map(ownText);
        const cue = order.findIndex((text) => text.startsWith("After I"));
        const tiny = order.findIndex((text) => text.startsWith("Tiny version"));
        expect(cue).toBeLessThan(tiny);
    });

    it("shows the whole recipe as it is typed", () => {
        openForm();
        typeInto(control("After I"), "brush my teeth");
        typeInto(control("Name"), "Floss");
        expect(mainText()).toContain("After I brush my teeth, I will floss.");
    });

    it("explains what the cue is", () => {
        openForm();
        const cueChoices = [
            ...document.querySelectorAll<HTMLInputElement>(
                'input[name="pearl"]',
            ),
        ].map((input) => input.closest("label")?.textContent ?? "");
        expect(cueChoices.join(" ")).toMatch(/already do/iu);
    });
});

describe("Newcomer: annoyance cues", () => {
    it("explains with an example what an annoyance cue is", () => {
        openForm();
        const pearl = must<HTMLInputElement>('input[name="pearl"]');
        expect(hintFor(pearl)).toMatch(/for example|e\.g\./iu);
    });

    it("asks what kind of cue it is as a choice, not a bare checkbox", () => {
        openForm();
        const choices = document.querySelectorAll(
            'main input[type="radio"][name="pearl"]',
        );
        expect(choices).toHaveLength(2);
    });
});

describe("Newcomer: color", () => {
    it("offers a handful of named colors instead of a color picker", () => {
        openForm();
        expect(document.querySelector('main input[type="color"]')).toBeNull();
        const swatches = document.querySelectorAll(
            'main input[type="radio"][name="color"]',
        );
        expect(swatches.length).toBeGreaterThanOrEqual(4);
        expect(swatches.length).toBeLessThanOrEqual(12);
    });

    it("names each color in words for screen readers", () => {
        openForm();
        const swatches = [
            ...document.querySelectorAll(
                'main input[type="radio"][name="color"]',
            ),
        ];
        expect(swatches.length).toBeGreaterThan(0);
        for (const swatch of swatches) {
            const name = swatch.closest("label")?.textContent ?? "";
            expect(name).not.toMatch(/#[0-9a-f]{3,6}/iu);
            expect(name.trim()).not.toBe("");
        }
    });

    it("says what the color is for", () => {
        openForm();
        expect(mainText()).toMatch(/color.*(done|finished)/iu);
    });
});

describe("Newcomer: optional parts", () => {
    it.each(["Celebrate with", "Reminder time"])(
        "marks %s as optional",
        (label) => {
            openForm();
            const field = labels().find((item) =>
                ownText(item).startsWith(label),
            );
            expect(field ? ownText(field) : "").toMatch(/optional/iu);
        },
    );

    it("explains what celebrating is for", () => {
        openForm();
        expect(hintFor(control("Celebrate with"))).toMatch(
            /right after|feel/iu,
        );
    });

    it("hides Plan when there are no plans to choose", () => {
        openForm();
        expect(hasField("Plan")).toBe(false);
    });
});

describe("Newcomer: mistakes and leaving", () => {
    it("shows a missing name on the Name field", () => {
        openForm();
        submitForm();
        expect(control("Name").getAttribute("aria-invalid")).toBe("true");
        expect(must("main form").textContent).toMatch(/name/iu);
    });

    it("has a Cancel that leaves without saving", () => {
        openForm();
        typeInto(control("Name"), "Floss");
        const cancel = [...document.querySelectorAll("main button")].find(
            (b) => b.textContent === "Cancel",
        );
        expect(cancel).toBeDefined();
        cancel?.dispatchEvent(new MouseEvent("click"));
        expect(savedHabits()).toHaveLength(0);
        expect(must("main h1").textContent).not.toBe("New habit");
    });

    it("asks before throwing away typed changes when a tab is tapped", () => {
        openForm();
        typeInto(control("Name"), "Floss");
        must<HTMLAnchorElement>('#mobileNav a[href="#/today"]').click();
        expect(document.querySelector("dialog")).not.toBeNull();
    });

    it("shows when the habit is next due in words", () => {
        openForm();
        expect(mainText()).not.toMatch(/Next: \d{4}-\d{2}-\d{2}/u);
    });

    it("updates the next due day when the repeat changes", () => {
        mount("#/habit/edit?id=h1", { ...empty, habits: [habit] });
        const before = must(".habit-form .empty:last-of-type").textContent;
        typeInto(control<HTMLSelectElement>("Repeat"), "weekdays");
        must<HTMLInputElement>('input[name="weekday"][value="5"]').click();
        expect(must(".habit-form .empty:last-of-type").textContent).not.toBe(
            before,
        );
    });
});

/** The screen audit of the habit form, field by field, for each type of habit. */
import { afterEach, describe, expect, it } from "vite-plus/test";
import { click, empty, mount, must } from "./helpers/app.ts";
import { math, pushUps } from "./helpers/audit.ts";
import {
    control,
    labels,
    ownText,
    savedHabits,
    submitForm,
    typeInto,
} from "./helpers/newcomer.ts";

const openForm = (): void => mount("#/habit/edit");
const chooseType = (kind: string): void =>
    typeInto(control<HTMLSelectElement>("Type"), kind);
const labelIndex = (start: string): number =>
    labels().findIndex((label) => ownText(label).startsWith(start));

afterEach(() => {
    document.body.innerHTML = "";
});

describe("Tiny Habits coach: annoyance cues", () => {
    it("asks When… instead of After I… for an annoyance", () => {
        openForm();
        must<HTMLInputElement>(
            'input[name="pearl"][value="annoyance"]',
        ).click();
        expect(labelIndex("When")).toBeGreaterThanOrEqual(0);
        expect(labelIndex("After I")).toBe(-1);
    });

    it("previews an annoyance recipe with When", () => {
        openForm();
        must<HTMLInputElement>(
            'input[name="pearl"][value="annoyance"]',
        ).click();
        typeInto(control("When"), "my phone buzzes");
        typeInto(control("Tiny version"), "take one slow breath");
        expect(must(".recipe-preview").textContent).toBe(
            "When my phone buzzes, I will take one slow breath.",
        );
    });

    it("says the tiny version finishes the sentence I will…", () => {
        openForm();
        const tiny = labels().find((label) =>
            ownText(label).startsWith("Tiny version"),
        );
        expect(tiny ? ownText(tiny) : "").toContain("I will");
    });

    it("shows the recipe right under the tiny version, before the stretches", () => {
        openForm();
        const add = [...document.querySelectorAll("main button")].find(
            (button) => button.textContent === "Add stretch",
        );
        expect(add).toBeDefined();
        expect(
            must(".recipe-preview").compareDocumentPosition(
                add ?? document.body,
            ) & Node.DOCUMENT_POSITION_FOLLOWING,
        ).toBeTruthy();
    });
});

describe("Harsh user: stretches for counts and timers", () => {
    it("doesn't offer a type per stretch on a timer, which is always minutes", () => {
        openForm();
        chooseType("timer");
        click("Add stretch");
        expect(document.querySelector('select[name^="levelKind-"]')).toBeNull();
    });

    it("gives examples that fit the type", () => {
        openForm();
        const checkExample = control("Tiny version").placeholder;
        chooseType("timer");
        expect(control("Tiny version").placeholder).not.toBe(checkExample);
    });

    it("names a measured level from its target when its name is left blank", () => {
        mount("#/habit/edit?id=push", { ...empty, habits: [pushUps] });
        typeInto(control("Tiny version"), "");
        typeInto(must<HTMLInputElement>('input[name="target-0"]'), "3");
        submitForm();
        expect(savedHabits()[0]?.levels[0]?.label).toBe("3 push-ups");
    });

    it("asks for the unit next to the levels it measures", () => {
        openForm();
        chooseType("count");
        expect(labelIndex("Unit")).toBeGreaterThan(labelIndex("After I"));
        expect(labelIndex("Unit")).toBeLessThan(labelIndex("Tiny version"));
    });
});

describe("Harsh user: levels that contradict themselves", () => {
    it("uses the habit's own unit in the examples", () => {
        mount("#/habit/edit?id=push", {
            ...empty,
            habits: [{ ...pushUps, unit: "lessons" }],
        });
        click("Add stretch");
        const examples = [
            ...document.querySelectorAll<HTMLInputElement>(
                'input[name^="level-"]',
            ),
        ]
            .map((input) => input.placeholder)
            .join(" ");
        expect(examples).toContain("lessons");
        expect(examples).not.toContain("push-ups");
    });

    it("points at a level whose name says a different number than its target", () => {
        mount("#/habit/edit?id=push", { ...empty, habits: [pushUps] });
        typeInto(must<HTMLInputElement>('input[name="level-2"]'), "Do 3");
        typeInto(must<HTMLInputElement>('input[name="target-2"]'), "4");
        submitForm();
        expect(savedHabits()[0]?.levels[2]?.target).toBe(25);
        expect(must('input[name="level-2"]').getAttribute("aria-invalid")).toBe(
            "true",
        );
        expect(must(".field-error").textContent).toMatch(/3.*4|4.*3/u);
    });
});

describe("Harsh user: removing the only measured stretch", () => {
    const removeSolve5 = (): void => {
        mount("#/habit/edit?id=math", { ...empty, habits: [math] });
        must<HTMLButtonElement>(
            'button[aria-label="Remove stretch 2"]',
        ).click();
    };

    it("drops the unit field once every level is done or not", () => {
        removeSolve5();
        expect(must('input[name="unit"]').closest("[hidden]")).not.toBeNull();
        expect(document.querySelector('input[name^="target-"]')).toBeNull();
    });

    it("saves a plain done-or-not habit", () => {
        removeSolve5();
        submitForm();
        const saved = savedHabits()[0];
        expect(saved?.kind).toBe("check");
        expect(saved?.levels.map((level) => level.label)).toEqual([
            "Look at a problem",
            "Solve it",
        ]);
    });

    it("repairs a habit already saved as counted with only done-or-not levels", () => {
        const stuck = { ...math, levels: math.levels.slice(0, 2) };
        mount("#/habit/edit?id=math", { ...empty, habits: [stuck] });
        submitForm();
        expect(savedHabits()[0]?.kind).toBe("check");
    });

    it("shows no amount on the habit's page afterward", () => {
        removeSolve5();
        submitForm();
        mount("#/habit/math", { ...empty, habits: savedHabits() });
        expect(
            document.querySelector(".log-day .btn-figure, .log-day .stepper"),
        ).toBeNull();
        expect(must(".log-day").textContent).not.toMatch(/0 \/ 1/u);
    });
});

describe("Harsh user: repeat", () => {
    it("doesn't promise a next day before any weekday is picked", () => {
        openForm();
        typeInto(control<HTMLSelectElement>("Repeat"), "weekdays");
        expect(must(".next-due").textContent).toMatch(/pick/iu);
    });
});

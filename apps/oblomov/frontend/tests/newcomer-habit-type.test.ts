/**
 * Persona: a newcomer who has never heard of Tiny Habits and won't read a manual. The habit form's type,
 * unit, targets, and stretches must explain themselves.
 */
import { describe, expect, it } from "vite-plus/test";
import { click, mount, must } from "./helpers/app.ts";
import {
    control,
    hasField,
    hintFor,
    labels,
    ownText,
    submitForm,
    savedHabits,
    typeInto,
} from "./helpers/newcomer.ts";

const openForm = (): void => mount("#/habit/edit");
const chooseType = (value: string): void =>
    typeInto(control<HTMLSelectElement>("Type"), value);

describe("Newcomer: choosing a type", () => {
    it("reads each type in words, not code names", () => {
        openForm();
        const options = [...control<HTMLSelectElement>("Type").options];
        for (const option of options) {
            expect(option.textContent).not.toBe(option.value);
        }
    });

    it.each([
        ["check", /done|tick/iu],
        ["count", /count|how many/iu],
        ["timer", /minutes|time/iu],
        ["limit", /at most|no more than/iu],
    ])(
        "says in the choice itself what the %s type means",
        (value, explanation) => {
            openForm();
            chooseType(value);
            const chosen =
                control<HTMLSelectElement>("Type").selectedOptions[0];
            expect(chosen?.textContent ?? "").toMatch(explanation);
        },
    );
});

describe("Newcomer: units", () => {
    it("hides Unit for a habit that is only done or not done", () => {
        openForm();
        expect(hasField("Unit")).toBe(false);
    });

    it("offers an example unit for a count habit", () => {
        openForm();
        chooseType("count");
        expect(control("Unit").placeholder).not.toBe("");
    });

    it("does not ask for a unit for a timer, since it is always minutes", () => {
        openForm();
        chooseType("timer");
        expect(hasField("Unit")).toBe(false);
    });
});

describe("Newcomer: targets", () => {
    it("names the unit next to the target", () => {
        openForm();
        chooseType("count");
        typeInto(control("Unit"), "push-ups");
        const target = labels().find((label) =>
            ownText(label).startsWith("Target"),
        );
        expect(target ? ownText(target) : "").toContain("push-ups");
    });

    it("says minutes, and that m:ss works, for a timer target", () => {
        openForm();
        chooseType("timer");
        const target = labels().find((label) =>
            /minutes/iu.test(ownText(label)),
        );
        expect(target).toBeDefined();
        expect(target?.querySelector("input")?.placeholder).toMatch(/:/u);
    });

    it("calls a limit's target a maximum", () => {
        openForm();
        chooseType("limit");
        expect(hasField("At most") || hasField("Maximum")).toBe(true);
    });

    it("brings up a number keypad for a target", () => {
        openForm();
        chooseType("count");
        const input = labels()
            .find((label) => ownText(label).startsWith("Target"))
            ?.querySelector("input");
        const isNumeric =
            input?.type === "number" ||
            ["numeric", "decimal"].includes(input?.inputMode ?? "");
        expect(isNumeric).toBe(true);
    });

    it("refuses a target that is not a number instead of saving NaN", () => {
        openForm();
        typeInto(control("Name"), "Push-ups");
        chooseType("count");
        const target = labels()
            .find((label) => ownText(label).startsWith("Target"))
            ?.querySelector("input");
        if (target) {
            typeInto(target, "lots");
        }
        submitForm();
        expect(savedHabits()).toHaveLength(0);
        expect(must("main form").textContent).toMatch(/number/iu);
    });
});

describe("Newcomer: stretches", () => {
    it("explains what a stretch is before you add one", () => {
        openForm();
        const add = [...document.querySelectorAll("main button")].find(
            (b) => b.textContent === "Add stretch",
        );
        expect(add ? hintFor(add) : "").toMatch(/bigger|more|good day/iu);
    });

    it("gives each stretch's type its own name, not a second Type", () => {
        openForm();
        click("Add stretch");
        const names = labels().map(ownText);
        expect(names.filter((name) => name === "Type")).toHaveLength(1);
    });

    it("suggests a stretch target above the tiny version's", () => {
        openForm();
        chooseType("count");
        const tinyTarget = labels()
            .find((label) => ownText(label).startsWith("Target"))
            ?.querySelector("input");
        if (tinyTarget) {
            typeInto(tinyTarget, "5");
        }
        click("Add stretch");
        const targets = labels()
            .filter((label) => ownText(label).startsWith("Target"))
            .map((label) => Number(label.querySelector("input")?.value));
        expect(targets[1]).toBeGreaterThan(5);
    });

    it("makes Remove stretch look and read like a button for that stretch", () => {
        openForm();
        click("Add stretch");
        const remove = [...document.querySelectorAll("main button")].find(
            (b) => b.textContent === "Remove stretch",
        );
        expect(remove?.getAttribute("aria-label") ?? "").toMatch(/stretch 1/iu);
    });

    it("points at the empty stretch when saving without its name", () => {
        openForm();
        typeInto(control("Name"), "Floss");
        click("Add stretch");
        submitForm();
        expect(control("Stretch 1").getAttribute("aria-invalid")).toBe("true");
    });
});

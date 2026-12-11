/** The habit form's cue, celebration, reminder, color, and plan fields. */
import type { Aspiration, Habit } from "@oblomov/domain/types";
import { h, hint, typedField } from "../dom.ts";
import { COLORS, DEFAULT_COLOR, isHabitColor } from "../ui/colors.ts";
import { option } from "./habit-repeat.ts";

function radio(
    group: string,
    choice: { readonly value: string; readonly checked: boolean },
    ...label: (Node | string)[]
): HTMLLabelElement {
    return h(
        "label",
        { class: "choice-option" },
        h("input", {
            type: "radio",
            name: group,
            value: choice.value,
            checked: choice.checked,
        }),
        ...label,
    );
}

/** The cue's label: something the user does follows "After I…"; an annoyance follows "When…". */
const cueLabel = (isAnnoyance: boolean): string =>
    isAnnoyance ? "When…" : "After I…";

/** Whether the cue is something the user does or something that annoys them, then the cue itself. */
export function cueFields(habit: Habit): HTMLElement {
    const anchor = typedField(cueLabel(habit.pearl), "anchor", {
        value: habit.anchor,
        type: "text",
        placeholder: habit.pearl
            ? "e.g. my phone buzzes"
            : "e.g. brush my teeth",
    });
    const routine = radio(
        "pearl",
        { value: "routine", checked: !habit.pearl },
        "Something I already do",
    );
    const annoyance = radio(
        "pearl",
        { value: "annoyance", checked: habit.pearl },
        "Something that annoys me",
    );
    const example = hint(
        routine.querySelector("input") ?? routine,
        "e.g. “My phone buzzes”, then take one breath.",
    );
    annoyance
        .querySelector("input")
        ?.setAttribute("aria-describedby", example.id);
    const choice = h(
        "fieldset",
        { class: "explained" },
        h("legend", { class: "field-label" }, "The cue is"),
        h("div", { class: "choice-row" }, routine, annoyance),
        example,
    );
    choice.addEventListener("change", () => {
        const isAnnoyance = annoyance.querySelector("input")?.checked ?? false;
        const input = anchor.querySelector("input");
        anchor.firstChild?.replaceWith(cueLabel(isAnnoyance));
        input?.setAttribute(
            "placeholder",
            isAnnoyance ? "e.g. my phone buzzes" : "e.g. brush my teeth",
        );
    });
    return h("div", { class: "field-group" }, choice, anchor);
}

function colorField(habit: Habit): HTMLElement {
    const chosen = isHabitColor(habit.color) ? habit.color : DEFAULT_COLOR;
    return h(
        "fieldset",
        {},
        h("legend", { class: "field-label" }, "Color when done"),
        h(
            "div",
            { class: "choice-row" },
            ...COLORS.map(([name, hex]) =>
                h(
                    "label",
                    { class: "color-choice" },
                    h("input", {
                        type: "radio",
                        name: "color",
                        value: hex,
                        checked: hex === chosen,
                        style: `--swatch: ${hex}`,
                    }),
                    name,
                ),
            ),
        ),
    );
}

/** Celebration, reminder, and color. */
export function detailFields(habit: Habit): HTMLElement {
    const celebration = typedField("Celebrate with (optional)", "celebration", {
        value: habit.celebration,
        type: "text",
        placeholder: "e.g. Smile and say “Yes”",
    });
    return h(
        "div",
        { class: "field-group" },
        h(
            "div",
            { class: "explained" },
            celebration,
            hint(
                celebration.querySelector("input") ?? celebration,
                "Right after you do it, to feel good.",
            ),
        ),
        typedField("Reminder time (optional)", "reminder", {
            value: habit.reminder ?? "",
            type: "time",
        }),
        colorField(habit),
    );
}

/** The plan to file the habit under; nothing to show while there are no plans. */
export function planField(
    plans: readonly Aspiration[],
    habitId: string,
): HTMLElement | null {
    if (!plans.length) {
        return null;
    }
    const planId =
        plans.find((a) => a.behaviors.some((b) => b.habitId === habitId))?.id ??
        "";
    return h(
        "label",
        {},
        "Plan (optional)",
        h(
            "select",
            { name: "plan" },
            option("", "No plan", !planId),
            ...plans.map((plan) =>
                option(plan.id, plan.text, plan.id === planId),
            ),
        ),
    );
}

/** The checked choice in a radio group. */
export const chosen = (form: HTMLFormElement, group: string): string =>
    form.querySelector<HTMLInputElement>(`input[name="${group}"]:checked`)
        ?.value ?? "";

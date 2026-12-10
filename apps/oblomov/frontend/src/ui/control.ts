/** One control per kind, shared by Today and the habit history. */
import { add, check, skip } from "@oblomov/domain/app-state";
import { doneOn, nextTarget } from "@oblomov/domain/progress";
import type { HabitKind } from "@oblomov/domain/types";
import { asOf } from "@oblomov/domain/versions";
import { button, h } from "../dom.ts";
import {
    amountDialog,
    at,
    commitProgress,
    type ControlInput,
} from "./amount.ts";
import { timerControl } from "./timer-control.ts";

function checkControl(input: ControlInput): HTMLElement {
    const { ctx, habit, day } = input;
    const box = h("input", {
        type: "checkbox",
        checked: doneOn(habit, ctx.store.current().log[habit.id] ?? {}, day),
        "aria-label": `Done: ${habit.name}`,
        "data-key": `check-${habit.id}`,
    });
    box.addEventListener("change", () => {
        commitProgress(input, (s) =>
            check(s, { ...at(input), level: box.checked ? 0 : null }),
        );
    });
    return h("div", { class: "habit-control" }, box);
}

/** "0 / 2" toward a target, or "0 / 2 max" for a limit, with the matching spoken label. */
function amountLabels(input: ControlInput, value: number) {
    const { habit, day } = input;
    const target = nextTarget(
        asOf(habit, day),
        input.ctx.store.current().log[habit.id]?.[day],
    );
    if (asOf(habit, day).kind === "limit") {
        return {
            text: `${value} / ${target} max`,
            spoken: `Set ${habit.name} amount, ${value} of at most ${target} ${habit.unit}`,
        };
    }
    return {
        text: `${value} / ${target}`,
        spoken: `Set ${habit.name} amount, ${value} of ${target} ${habit.unit}`,
    };
}

function stepButton(
    input: ControlInput,
    step: {
        readonly delta: number;
        readonly text: string;
        readonly spoken: string;
    },
): HTMLButtonElement {
    const control = button(
        step.text,
        () =>
            commitProgress(input, (s) =>
                add(s, { ...at(input), delta: step.delta }),
            ),
        "btn btn-icon",
    );
    control.setAttribute("aria-label", step.spoken);
    control.dataset.key = `${step.delta > 0 ? "plus" : "minus"}-${input.habit.id}`;
    return control;
}

function countControl(input: ControlInput): HTMLElement {
    const { ctx, habit, day } = input;
    const value = ctx.store.current().log[habit.id]?.[day]?.value ?? 0;
    const labels = amountLabels(input, value);
    const subtract = stepButton(input, {
        delta: -1,
        text: "−",
        spoken: `Subtract one from ${habit.name}`,
    });
    subtract.disabled = value <= 0;
    const increase = stepButton(input, {
        delta: 1,
        text: "+",
        spoken: `Add one to ${habit.name}`,
    });
    const amount = button(
        labels.text,
        () => amountDialog(input),
        "btn btn-figure",
    );
    amount.setAttribute("aria-label", labels.spoken);
    amount.dataset.key = `amount-${habit.id}`;
    return h(
        "div",
        { class: "habit-control" },
        h("div", { class: "stepper" }, subtract, amount, increase),
        h("span", { class: "amount-unit" }, habit.unit),
    );
}

const controls: Record<HabitKind, (input: ControlInput) => HTMLElement> = {
    check: checkControl,
    count: countControl,
    timer: timerControl,
    limit: countControl,
};
export const control = (input: ControlInput): HTMLElement =>
    controls[asOf(input.habit, input.day).kind](input);
export function skipButton(input: ControlInput): HTMLButtonElement {
    const skipped =
        input.ctx.store.current().log[input.habit.id]?.[input.day]?.skipped ??
        false;
    return button(
        skipped ? "Unskip" : "Skip",
        () =>
            input.ctx.store.commit((s) =>
                skip(s, { ...at(input), on: !skipped }),
            ),
        "btn btn-quiet",
    );
}

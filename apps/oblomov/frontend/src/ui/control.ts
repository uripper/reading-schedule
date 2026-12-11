/** One control per kind, shared by Today and the habit history. */
import { add, skip } from "@oblomov/domain/app-state";
import { nextTarget } from "@oblomov/domain/progress";
import type { HabitKind } from "@oblomov/domain/types";
import { asOf } from "@oblomov/domain/versions";
import { button, h, hint } from "../dom.ts";
import {
    amountDialog,
    at,
    commitProgress,
    type ControlInput,
} from "./amount.ts";
import { hasLadder, levelToggles, showsAmount } from "./level-view.ts";
import { timerControl } from "./timer-control.ts";

/** A check habit is one labelled toggle per version (the tiny one alone, if that's all), never a bare checkbox. */
function checkControl(input: ControlInput): HTMLElement {
    return h(
        "div",
        {
            class: "habit-control level-ladder",
            role: "group",
            "aria-label": input.habit.name,
        },
        ...levelToggles(input),
    );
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
    const tapHint = hint(amount, "Tap to type an amount.");
    tapHint.classList.add("visually-hidden");
    const ladder = hasLadder(asOf(habit, day)) ? levelToggles(input) : [];
    return h(
        "div",
        { class: "habit-control" },
        ...(ladder.length
            ? [h("div", { class: "level-ladder" }, ...ladder)]
            : []),
        ...(showsAmount(input)
            ? [
                  h(
                      "div",
                      { class: "control-row" },
                      h(
                          "div",
                          { class: "stepper" },
                          subtract,
                          amount,
                          increase,
                      ),
                      h("span", { class: "amount-unit" }, habit.unit),
                  ),
                  tapHint,
              ]
            : []),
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
        "btn",
    );
}

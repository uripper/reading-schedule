/** One control per kind, shared by Today and the habit history. */
import {
    add,
    check,
    skip,
    setTotal,
    toggleTimer,
} from "@oblomov/domain/app-state";
import type { AppState } from "@oblomov/domain/app-state";
import { doneOn, nextTarget } from "@oblomov/domain/progress";
import {
    formatDuration,
    isLongSession,
    parseDuration,
} from "@oblomov/domain/timer";
import type { DateKey, Habit, HabitKind } from "@oblomov/domain/types";
import { asOf } from "@oblomov/domain/versions";
import type { Context } from "../context.ts";
import { button, h } from "../dom.ts";

interface ControlInput {
    ctx: Context;
    habit: Habit;
    day: DateKey;
}
const at = ({ habit, day }: ControlInput) => ({ habitId: habit.id, day });

function commitProgress(
    input: ControlInput,
    change: (state: AppState) => AppState,
): void {
    const { ctx, habit, day } = input;
    const before = doneOn(habit, ctx.store.current().log[habit.id] ?? {}, day);
    ctx.store.commit(change);
    if (
        !before &&
        doneOn(habit, ctx.store.current().log[habit.id] ?? {}, day)
    ) {
        ctx.celebrate(habit);
    }
}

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

function amountDialog(input: ControlInput): void {
    const { ctx, habit } = input;
    const dialog = h("dialog", { class: "dialog" });
    const form = h("form", { method: "dialog" });
    const amount = h("input", {
        type: "text",
        inputmode: "decimal",
        "aria-label": habit.kind === "timer" ? "Minutes or m:ss" : "Amount",
        required: "",
    });
    const apply = (mode: "add" | "set") => {
        const value =
            habit.kind === "timer"
                ? parseDuration(amount.value)
                : Number(amount.value);
        if (value === null || !Number.isFinite(value) || value < 0) {
            ctx.announce("Enter a valid amount.");
            return;
        }
        commitProgress(input, (s) =>
            mode === "add"
                ? add(s, { ...at(input), delta: value })
                : setTotal(s, { ...at(input), value }),
        );
        dialog.close();
        dialog.remove();
    };
    form.append(
        h("h2", {}, "Enter an amount"),
        amount,
        button("Add", () => apply("add"), "btn btn-primary"),
        button("Set total", () => apply("set")),
        button(
            "Cancel",
            () => {
                dialog.close();
                dialog.remove();
            },
            "btn btn-quiet",
        ),
    );
    dialog.append(form);
    document.body.append(dialog);
    dialog.showModal();
    amount.focus();
}

function countControl(input: ControlInput): HTMLElement {
    const { ctx, habit, day } = input;
    const entry = ctx.store.current().log[habit.id]?.[day];
    const value = entry?.value ?? 0;
    const target = nextTarget(asOf(habit, day), entry);
    const subtract = button(
        "−",
        () => commitProgress(input, (s) => add(s, { ...at(input), delta: -1 })),
        "btn btn-icon",
    );
    const increase = button(
        "+",
        () => commitProgress(input, (s) => add(s, { ...at(input), delta: 1 })),
        "btn btn-icon",
    );
    const amount = button(
        `${value} / ${target}`,
        () => amountDialog(input),
        "btn btn-figure",
    );
    subtract.setAttribute("aria-label", `Subtract one from ${habit.name}`);
    increase.setAttribute("aria-label", `Add one to ${habit.name}`);
    amount.setAttribute(
        "aria-label",
        `Set ${habit.name} amount, ${value} of ${target} ${habit.unit}`,
    );
    return h(
        "div",
        { class: "habit-control" },
        h("div", { class: "stepper" }, subtract, amount, increase),
        h("span", { class: "amount-unit" }, habit.unit),
    );
}

function timerControl(input: ControlInput): HTMLElement {
    const { ctx, habit, day } = input;
    const state = ctx.store.current();
    const startedAt = state.timers[habit.id];
    const elapsed =
        startedAt === undefined ? 0 : (Date.now() - startedAt) / 60_000;
    const value = (state.log[habit.id]?.[day]?.value ?? 0) + elapsed;
    const toggle = () => {
        if (startedAt !== undefined && isLongSession(startedAt, Date.now())) {
            ctx.confirm("Keep this timer run?", () =>
                commitProgress(input, (s) =>
                    toggleTimer(s, { ...at(input), now: Date.now() }),
                ),
            );
            return;
        }
        commitProgress(input, (s) =>
            toggleTimer(s, { ...at(input), now: Date.now() }),
        );
    };
    return h(
        "div",
        { class: "habit-control" },
        button(
            formatDuration(value),
            () => amountDialog(input),
            "btn btn-figure",
        ),
        button(
            startedAt === undefined ? "Start" : "Stop",
            toggle,
            "btn btn-secondary",
        ),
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

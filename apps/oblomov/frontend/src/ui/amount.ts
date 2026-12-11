/** Logging progress on one habit and day: celebrating when it becomes done, and typing an amount. */
import { add, setTotal, type AppState } from "@oblomov/domain/app-state";
import { doneOn } from "@oblomov/domain/progress";
import { formatDuration, parseDuration } from "@oblomov/domain/timer";
import type { DateKey, Habit } from "@oblomov/domain/types";
import type { Context } from "../context.ts";
import { button, h } from "../dom.ts";
import { closeDialog, openDialog } from "./dialog.ts";

/** One habit's control on one day. */
export interface ControlInput {
    ctx: Context;
    habit: Habit;
    day: DateKey;
}
export const at = ({ habit, day }: ControlInput) => ({
    habitId: habit.id,
    day,
});

/** Saves a change, celebrating if it made the day done. */
export function commitProgress(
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

function typedValue(habit: Habit, text: string): number | null {
    const value =
        habit.kind === "timer" ? parseDuration(text) : Number(text.trim());
    if (value === null || !Number.isFinite(value) || value < 0) {
        return null;
    }
    return value;
}

/** The day's amount in its unit: "12 push-ups", or "3:12" for a timer. */
function soFar(input: ControlInput): string {
    const value =
        input.ctx.store.current().log[input.habit.id]?.[input.day]?.value ?? 0;
    if (input.habit.kind === "timer") {
        return formatDuration(value);
    }
    return `${value} ${input.habit.unit}`.trim();
}

/** Type an amount to add to the day, or to replace its total. Enter adds. */
export function amountDialog(input: ControlInput): void {
    const { habit } = input;
    const amount = h("input", {
        type: "text",
        inputmode: "decimal",
        "aria-label": habit.kind === "timer" ? "Minutes or m:ss" : "Amount",
        required: "",
    });
    const error = h("p", { class: "field-error" });
    const form = h("form", { method: "dialog" });
    const dialog = openDialog(
        h("h2", {}, habit.name),
        h("p", { class: "field-hint" }, `So far today: ${soFar(input)}`),
        form,
    );
    error.id = `${dialog.getAttribute("aria-labelledby") ?? "amount"}-error`;
    amount.setAttribute("aria-describedby", error.id);
    const apply = (mode: "add" | "set") => {
        const value = typedValue(habit, amount.value);
        if (value === null) {
            error.textContent = "Enter a valid amount.";
            amount.setAttribute("aria-invalid", "true");
            amount.focus();
            return;
        }
        commitProgress(input, (s) =>
            mode === "add"
                ? add(s, { ...at(input), delta: value })
                : setTotal(s, { ...at(input), value }),
        );
        closeDialog(dialog);
    };
    form.addEventListener("submit", (event) => {
        event.preventDefault();
        apply("add");
    });
    form.append(
        amount,
        error,
        button("Add", () => apply("add"), "btn btn-primary"),
        button("Set total", () => apply("set")),
        button("Cancel", () => closeDialog(dialog), "btn btn-quiet"),
    );
    amount.focus();
}

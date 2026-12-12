/** Numeric progress is a daily total, independent of the number of check-ins. */
import { levelReached } from "@oblomov/domain/progress";
import type { Habit, HabitLog, Level, Entry } from "@oblomov/domain/types";
import { button, h } from "./dom.ts";

export interface Counter {
    unit: string;
    levels: Level[];
    values: Record<number, number>;
}

export function counterOf(habit: Habit, log: HabitLog): Counter | undefined {
    if (habit.kind !== "count") {
        return undefined;
    }
    const values: Record<number, number> = {};
    for (const [date, entry] of Object.entries(log)) {
        if (!entry.skipped) {
            values[Date.parse(date) / 86400000] = entry.value;
        }
    }
    return { unit: habit.unit, levels: habit.levels, values };
}
export function countLevel(counter: Counter, value: number) {
    const entry = { value, level: value > 0 ? 0 : undefined };
    return levelReached(
        { kind: "count", levels: counter.levels } as Habit,
        entry,
    );
}

export function countEntry(day: number, counter: Counter, done: boolean) {
    const value = counter.values[day] ?? 0;
    const entry: Entry = { value };
    if (done && counter.levels[0]?.check) {
        entry.level = 0;
    }
    if (entry.value > 0 || entry.level !== undefined) {
        return entry;
    }
}

export function countInput(value: number, label: string, id: string) {
    const input = h("input", {
        id,
        type: "number",
        inputmode: "numeric",
        min: 0,
        step: 1,
        required: true,
        value: String(value),
        "aria-label": label,
    });
    input.addEventListener("focus", () => input.select());
    return input;
}

export function counterControl(
    counter: Counter,
    day: number,
    save: (value: number) => void,
) {
    const value = counter.values[day] ?? 0;
    const input = countInput(value, "Today's total", "dailyCount");
    function adjust(delta: number) {
        const current = input.validity.valid ? input.valueAsNumber : value;
        save(Math.max(0, current + delta));
    }
    function step(delta: number) {
        const more = delta > 0;
        const control = button(
            more ? "+" : "−",
            () => adjust(delta),
            "count-step",
        );
        control.id = more ? "increaseCount" : "decreaseCount";
        control.setAttribute("aria-label", more ? "Add one" : "Subtract one");
        control.disabled = !more && !value;
        control.onmousedown = (event) => event.preventDefault();
        return control;
    }
    bindInput(input, value, save);
    return h(
        "div",
        { class: "daily-counter" },
        h("label", { for: input.id }, "Today"),
        h("div", { class: "count-controls" }, step(-1), input, step(1)),
        h("span", {}, counter.unit),
    );
}
function bindInput(
    input: HTMLInputElement,
    value: number,
    save: (value: number) => void,
) {
    input.onchange = () => {
        if (!input.checkValidity()) {
            input.value = String(value);
            return;
        }
        if (input.valueAsNumber !== value) {
            save(input.valueAsNumber);
        }
    };
    input.onkeydown = (event) => {
        if (event.key === "Enter") {
            input.blur();
        }
        if (event.key === "Escape") {
            input.value = String(value);
            input.blur();
        }
    };
}

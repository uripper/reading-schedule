/** Numeric progress is a daily total, independent of the number of check-ins. */
import { levelReached } from "@oblomov/domain/progress";
import type { Habit, HabitLog, Level, Entry } from "@oblomov/domain/types";
import { button, h } from "./dom.ts";

// Only inflect known units. Abbreviations and custom labels stay as entered.
const regularUnits = new Set(
    (
        "thing item time rep repetition set chinup chin-up pullup pull-up pushup push-up situp sit-up squat step lap mile kilometer metre meter minute second hour day week month " +
        "cup bottle coffee page book chapter word sentence paragraph lesson problem question card flashcard exercise session round breath task point song run walk"
    ).split(" "),
);
export function countUnit(unit: string, value: number) {
    return unit.replace(/[a-z-]+$/iu, (word) => {
        const singular = word.replace(/s$/iu, "");
        if (!regularUnits.has(singular.toLowerCase())) {
            return word;
        }
        const suffix = word === word.toUpperCase() ? "S" : "s";
        return value === 1 ? singular : singular + suffix;
    });
}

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
    const unit = countSuffix(counter, input, value);
    bindInput(input, value, save);
    return h(
        "div",
        { class: "daily-counter" },
        h("label", { for: input.id }, "Today"),
        h("div", { class: "count-controls" }, step(-1), input, step(1)),
        unit,
    );
}
function countSuffix(counter: Counter, input: HTMLInputElement, value: number) {
    const unit = h("span", {}, progressText(counter, value));
    input.oninput = () => {
        unit.textContent = progressText(counter, input.valueAsNumber);
    };
    return unit;
}
function bindInput(
    input: HTMLInputElement,
    value: number,
    save: (value: number) => void,
) {
    input.onchange = () => {
        if (!input.checkValidity()) {
            input.value = String(value);
            input.dispatchEvent(new Event("input"));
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
            input.dispatchEvent(new Event("input"));
            input.blur();
        }
    };
}

function targetText(level: Level, unit: string) {
    if (level.check) {
        return level.label || "Check off stretch";
    }
    const amount = [level.target, countUnit(unit, level.target)]
        .filter(Boolean)
        .join(" ");
    return level.label &&
        level.label !== amount &&
        level.label !== [level.target, unit].join(" ")
        ? amount + " (" + level.label + ")"
        : amount;
}

export function countStretches(
    counter: Counter,
    day: number,
    save: (value: number) => void,
) {
    const value = counter.values[day] ?? 0;
    const reached = countLevel(counter, value);
    const next = counter.levels[Math.max(1, reached + 1)];
    const summary = next
        ? "Next stretch: " + targetText(next, counter.unit)
        : "All stretches reached";
    const list = h("ul");
    for (const [index, level] of counter.levels.entries()) {
        if (!index) {
            continue;
        }
        const text = targetText(level, counter.unit);
        const row = h("li", {}, index <= reached ? "✓ " + text : text);
        if (!level.check && level.target > value) {
            row.append(
                button(
                    "Set total to " + level.target,
                    () => save(level.target),
                    "quiet",
                ),
            );
        }
        list.append(row);
    }
    return stretchList(summary, list);
}
function stretchList(summary: string, list: HTMLUListElement) {
    const panel = h(
        "details",
        { id: "countStretches" },
        h("summary", {}, summary),
        list,
    );

    panel.ontoggle = () => {
        if (!panel.open) {
            return;
        }
        const target =
            list.querySelector("button")?.parentElement ??
            list.lastElementChild;
        if (target) {
            list.scrollTop =
                target.getBoundingClientRect().top -
                list.getBoundingClientRect().top +
                list.scrollTop -
                list.clientHeight / 2;
        }
    };
    return panel;
}

function progressText(counter: Counter, value: number) {
    const tiny = counter.levels[0];
    if (tiny && !tiny.check && tiny.target > 1 && value < tiny.target) {
        return (
            "of " +
            tiny.target +
            " " +
            countUnit(counter.unit, tiny.target)
        ).trim();
    }
    return countUnit(counter.unit, value);
}

export function countTargets(
    existing: Level[],
    tiny: number,
    stretchText: string,
): Level[] | null {
    const first = existing[0] ?? { label: "", target: 1 };
    if (first.check) {
        return existing;
    }
    if (!Number.isSafeInteger(tiny) || tiny < 1) {
        return null;
    }
    const floor = { ...first, target: tiny };
    const rest = existing.slice(1);
    if (rest.some((level) => level.check)) {
        return rest.some((level) => !level.check && level.target <= tiny)
            ? null
            : [floor, ...rest];
    }
    return measuredTargets(floor, rest, stretchText);
}

function measuredTargets(first: Level, rest: Level[], stretchText: string) {
    const levels = [first];
    const targets = stretchText.trim()
        ? stretchText
              .trim()
              .split(/[,\s]+/u)
              .map(Number)
        : [];
    const byTarget = new Map(rest.map((level) => [level.target, level]));
    let last = first.target;
    for (const target of targets) {
        if (!Number.isSafeInteger(target) || target <= last) {
            return null;
        }
        levels.push(byTarget.get(target) ?? { target, label: "" });
        last = target;
    }
    return levels;
}

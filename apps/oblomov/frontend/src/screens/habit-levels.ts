/** The habit form's type, unit, tiny version, and stretches: what counts as done, and how much. */
import {
    isMixed,
    levelKind,
    setKind,
    removeLevel,
    setLevelKind,
} from "@oblomov/domain/levels";
import { parseDuration } from "@oblomov/domain/timer";
import type { Habit, HabitKind, Level } from "@oblomov/domain/types";
import { button, explained, h, hint, typedField } from "../dom.ts";
import { option } from "./habit-repeat.ts";
import { valueOf } from "./repeat-reading.ts";

const KIND_WORDS: Record<HabitKind, string> = {
    check: "Done or not",
    count: "Count toward a target",
    timer: "Timer, in minutes",
    limit: "Limit, at most",
};
const KINDS = Object.keys(KIND_WORDS) as HabitKind[];
const STRETCH_KINDS: HabitKind[] = ["check", "count", "timer"];
const NUMBER = /^\d+(\.\d+)?$/u;

/** A unit only means something for counts and limits; timers are always minutes. */
const hasUnit = (habit: Habit): boolean =>
    habit.kind === "count" || habit.kind === "limit";

/** What a target is called: "Target (push-ups)", "Target (minutes)", or "At most (coffees)". */
function targetLabel(kind: HabitKind, unit: string): string {
    if (kind === "timer") {
        return "Target (minutes)";
    }
    const what = unit.trim() || "times";
    return kind === "limit" ? `At most (${what})` : `Target (${what})`;
}

/** A typed target in its habit's measure, or null if it isn't a number. */
export function parseTarget(kind: HabitKind, text: string): number | null {
    if (kind === "timer") {
        return parseDuration(text);
    }
    return NUMBER.test(text.trim()) ? Number(text) : null;
}

function targetField(habit: Habit, index: number, unit: string): HTMLElement {
    const kind = levelKind(habit, index);
    const field = typedField(targetLabel(kind, unit), `target-${index}`, {
        value: String(habit.levels[index]?.target ?? 1),
        type: "text",
        placeholder: kind === "timer" ? "e.g. 10 or 2:30" : "e.g. 5",
    });
    field.querySelector("input")?.setAttribute("inputmode", "decimal");
    return field;
}

function stretchType(habit: Habit, index: number): HTMLElement {
    return h(
        "label",
        {},
        `Stretch ${index} type`,
        h(
            "select",
            { name: `levelKind-${index}` },
            ...STRETCH_KINDS.map((kind) =>
                option(
                    kind,
                    KIND_WORDS[kind],
                    levelKind(habit, index) === kind,
                ),
            ),
        ),
    );
}

/** Examples for the tiny version and a stretch, in the habit's own unit, so they fit what it measures. */
function examples(
    kind: HabitKind,
    unit: string,
): readonly [tiny: string, stretch: string] {
    const what = unit.trim() || "times";
    switch (kind) {
        case "check":
            return ["e.g. floss one tooth", "e.g. floss every tooth"];
        case "timer":
            return ["e.g. sit for a minute", "e.g. sit for 10 minutes"];
        case "limit":
            return [`e.g. at most 2 ${what}`, `e.g. at most 1 ${what}`];
        case "count":
            return [`e.g. 1 ${what}`, `e.g. 5 ${what}`];
    }
}

function levelName(habit: Habit, index: number, unit: string): HTMLElement {
    const isTiny = index === 0;
    const [tinyExample, stretchExample] = examples(
        levelKind(habit, index),
        unit,
    );
    const isMeasured = levelKind(habit, index) !== "check";
    const name = typedField(
        isTiny ? "Tiny version (I will…)" : `Stretch ${index}`,
        `level-${index}`,
        {
            value: habit.levels[index]?.label ?? "",
            type: "text",
            placeholder: `${isTiny ? tinyExample : stretchExample}${isMeasured ? " (or leave blank)" : ""}`,
        },
    );
    if (!isTiny) {
        return name;
    }
    return h(
        "div",
        { class: "explained" },
        name,
        hint(
            name.querySelector("input") ?? name,
            "Easy enough for your worst day.",
        ),
    );
}

function removeStretch(index: number, remove: () => void): HTMLButtonElement {
    const removeButton = button("Remove stretch", remove, "btn btn-danger");
    removeButton.setAttribute("aria-label", `Remove stretch ${index}`);
    return removeButton;
}

/** The fields for one level; `remove` drops a stretch. */
function levelRow(
    habit: Habit,
    at: { readonly index: number; readonly unit: string },
    remove: () => void,
): HTMLElement {
    const { index, unit } = at;
    const row = h("div", { class: "level-row" }, levelName(habit, index, unit));
    if (index > 0 && (habit.kind === "check" || isMixed(habit))) {
        row.append(stretchType(habit, index));
    }
    if (levelKind(habit, index) !== "check") {
        row.append(targetField(habit, index, unit));
    }
    if (index > 0) {
        row.append(removeStretch(index, remove));
    }
    return row;
}

/** A measured level left unnamed is called by its target: "3 push-ups", "5 min". */
function measuredName(habit: Habit, target: number, kind: HabitKind): string {
    if (kind === "check") {
        return "";
    }
    return `${target} ${kind === "timer" ? "min" : habit.unit}`.trim();
}

/** The levels as typed so far; anything unreadable keeps its last value. */
function readLevels(form: HTMLFormElement, habit: Habit): Level[] {
    return habit.levels.map((old, index) => {
        const kind = levelKind(habit, index);
        const target =
            kind === "check"
                ? 1
                : parseTarget(kind, valueOf(form, `target-${index}`));
        const typed = valueOf(form, `level-${index}`).trim();
        const level: Level = {
            label: typed || measuredName(habit, target ?? old.target, kind),
            target: target ?? old.target,
        };
        return old.check ? { ...level, check: true } : level;
    });
}

/** The type and unit fields, the level fields, and the habit as currently set up in them. */
export interface LevelsEditor {
    readonly typeFields: HTMLElement;
    readonly levelFields: HTMLElement;
    current(): Habit;
}

export function levelsEditor(
    form: HTMLFormElement,
    initial: Habit,
): LevelsEditor {
    let habit = initial;
    const kindSelect = h(
        "select",
        { name: "kind" },
        ...KINDS.map((kind) =>
            option(kind, KIND_WORDS[kind], levelKind(habit, 0) === kind),
        ),
    );
    const unit = typedField("Unit", "unit", {
        value: habit.unit,
        type: "text",
        placeholder: "e.g. glasses, pages, push-ups",
    });
    const unitInput = unit.querySelector("input");
    const unitField = h("div", {}, unit);
    const levels = h("div", { class: "level-fields" });
    const preview = h("p", { class: "recipe-preview", "aria-live": "polite" });
    const latest = (): Habit => ({ ...habit, levels: readLevels(form, habit) });
    const render = (): void => {
        kindSelect.value = levelKind(habit, 0);
        unitField.hidden = !hasUnit(habit);
        const typedUnit = unitInput?.value ?? "";
        const rows = habit.levels.map((_, index) =>
            levelRow(habit, { index, unit: typedUnit }, () => {
                habit = removeLevel(latest(), index);
                render();
            }),
        );
        // The recipe reads right after the tiny version it ends with.
        levels.replaceChildren(...rows.slice(0, 1), preview, ...rows.slice(1));
    };
    kindSelect.addEventListener("change", () => {
        habit = setKind(latest(), kindSelect.value as HabitKind);
        render();
    });
    unitInput?.addEventListener("input", () => {
        habit = latest();
        render();
    });
    levels.addEventListener("change", (event) => {
        const select = event.target;
        if (
            select instanceof HTMLSelectElement &&
            select.name.startsWith("levelKind-")
        ) {
            const index = Number(select.name.slice("levelKind-".length));
            habit = setLevelKind(latest(), index, select.value as HabitKind);
            render();
        }
    });
    const add = button("Add stretch", () => {
        const current = latest();
        const lastTarget = current.levels.at(-1)?.target ?? 1;
        const stretch: Level = {
            label: "",
            target: habit.kind === "check" ? 1 : lastTarget * 2,
        };
        habit = { ...current, levels: [...current.levels, stretch] };
        render();
    });
    render();
    return {
        typeFields: h(
            "div",
            { class: "field-group" },
            h("label", {}, "Type", kindSelect),
        ),
        levelFields: h(
            "div",
            { class: "field-group" },
            unitField,
            levels,
            explained(add, "Bigger versions for good days. Tiny still counts."),
        ),
        current: latest,
    };
}

/** The unit to save: minutes for timers, nothing for done-or-not habits. */
export function unitFor(habit: Habit, typed: string): string {
    if (habit.kind === "timer") {
        return "min";
    }
    return hasUnit(habit) ? typed.trim() : "";
}

/** Create and edit a habit, including its levels and repeat schedule. */
import {
    fileUnderPlan,
    linkBehavior,
    saveHabit,
} from "@oblomov/domain/app-state";
import { newHabit } from "@oblomov/domain/habit";
import { setKind, setLevelKind } from "@oblomov/domain/levels";
import { nextDue } from "@oblomov/domain/schedule";
import { parseDuration } from "@oblomov/domain/timer";
import type { Habit, HabitKind, Level } from "@oblomov/domain/types";
import { applyEdit } from "@oblomov/domain/versions";
import type { Context } from "../context.ts";
import { button, field, h, heading, typedField } from "../dom.ts";
import { option, repeatFields, scheduleFrom, valueOf } from "./habit-repeat.ts";

const kinds: HabitKind[] = ["check", "count", "timer", "limit"];
function levelFields(input: {
    level: Level;
    index: number;
    habit: Habit;
    remove: () => void;
}): HTMLElement {
    const { level, index, habit, remove } = input;
    const row = h(
        "div",
        { class: "level-row" },
        field(
            index === 0 ? "Tiny version" : `Stretch ${index}`,
            `level-${index}`,
            level.label,
        ),
    );
    if (habit.kind !== "check" || index > 0) {
        row.append(field("Target", `target-${index}`, String(level.target)));
    }
    if (index > 0) {
        if (habit.kind !== "limit") {
            row.append(
                h(
                    "label",
                    {},
                    "Type",
                    h(
                        "select",
                        { name: `levelKind-${index}` },
                        ...["check", "count", "timer"].map((kind) =>
                            option(
                                kind,
                                kind,
                                (level.check ? "check" : habit.kind) === kind,
                            ),
                        ),
                    ),
                ),
            );
        }
        row.append(
            button("Remove stretch", remove, "btn btn-quiet btn-danger"),
        );
    }
    return row;
}

function readLevels(form: HTMLFormElement, habit: Habit): Level[] {
    return habit.levels.map((old, index) => {
        const targetText = valueOf(form, `target-${index}`);
        const target =
            habit.kind === "timer"
                ? parseDuration(targetText)
                : Number(targetText);
        return {
            label: valueOf(form, `level-${index}`).trim(),
            target: habit.kind === "check" ? 1 : Math.max(1, target ?? 1),
            ...(valueOf(form, `levelKind-${index}`) === "check"
                ? { check: true }
                : {}),
        };
    });
}

function updatedHabit(form: HTMLFormElement, habit: Habit): Habit {
    let next: Habit = {
        ...habit,
        name: valueOf(form, "name").trim(),
        unit: valueOf(form, "unit"),
        levels: readLevels(form, habit),
        schedule: scheduleFrom(form),
        anchor: valueOf(form, "anchor"),
        pearl:
            form.querySelector<HTMLInputElement>('input[name="pearl"]')
                ?.checked ?? false,
        celebration: valueOf(form, "celebration"),
        reminder: valueOf(form, "reminder") || null,
        color: valueOf(form, "color"),
    };
    for (const [index] of next.levels.entries()) {
        const kind = valueOf(form, `levelKind-${index}`);
        if (kind) {
            next = setLevelKind(next, index, kind as HabitKind);
        }
    }
    return next;
}

function saveForm(
    ctx: Context,
    form: HTMLFormElement,
    input: { habit: Habit; saved?: Habit; query: URLSearchParams },
): void {
    let next = updatedHabit(form, input.habit);
    if (!next.name || next.levels.some((level) => !level.label)) {
        ctx.announce("Enter a name and a label for every level.");
        return;
    }
    if (input.saved) {
        next = applyEdit(input.saved, next, ctx.day);
    }
    const habit = next;
    ctx.store.commit((state) => saveHabit(state, habit));
    const [aspirationId, behaviorId] =
        input.query.get("from")?.split(":") ?? [];
    if (aspirationId && behaviorId) {
        ctx.store.commit((state) =>
            linkBehavior(state, {
                aspirationId,
                behaviorId,
                habitId: habit.id,
            }),
        );
    } else {
        ctx.store.commit((state) =>
            fileUnderPlan(state, {
                habitId: habit.id,
                planId: valueOf(form, "plan") || null,
                newBehaviorId: ctx.newId(),
            }),
        );
    }
    ctx.go(`/habit/${habit.id}`);
}

function levelsEditor(form: HTMLFormElement, initial: Habit): () => Habit {
    let habit = initial;
    const levels = h("div", { class: "level-fields" });
    const render = () => {
        levels.replaceChildren(
            ...habit.levels.map((level, index) =>
                levelFields({
                    level,
                    index,
                    habit,
                    remove: () => {
                        habit = {
                            ...habit,
                            levels: readLevels(form, habit).filter(
                                (_, at) => at !== index,
                            ),
                        };
                        render();
                    },
                }),
            ),
        );
    };
    const type = form.querySelector<HTMLSelectElement>('select[name="kind"]');
    type?.addEventListener("change", () => {
        habit = setKind(
            { ...habit, levels: readLevels(form, habit) },
            type.value as HabitKind,
        );
        render();
    });
    render();
    form.append(
        levels,
        button("Add stretch", () => {
            habit = {
                ...habit,
                levels: [...readLevels(form, habit), { label: "", target: 1 }],
            };
            render();
        }),
    );
    return () => habit;
}

function appendPlanFields(
    form: HTMLFormElement,
    ctx: Context,
    habit: Habit,
): void {
    const plans = ctx.store.current().aspirations;
    const planId =
        plans.find((a) => a.behaviors.some((b) => b.habitId === habit.id))
            ?.id ?? "";
    form.append(
        h(
            "label",
            {},
            "Plan",
            h(
                "select",
                { name: "plan" },
                option("", "No plan", !planId),
                ...plans.map((plan) =>
                    option(plan.id, plan.text, plan.id === planId),
                ),
            ),
        ),
    );
    form.append(
        field("After I…", "anchor", habit.anchor),
        h(
            "label",
            {},
            h("input", {
                type: "checkbox",
                name: "pearl",
                checked: habit.pearl,
            }),
            "Use an annoyance as the cue",
        ),
    );
    form.append(
        field("Celebrate with", "celebration", habit.celebration),
        typedField("Reminder time", "reminder", {
            value: habit.reminder ?? "",
            type: "time",
        }),
        typedField("Color", "color", {
            value: habit.color || "#246b61",
            type: "color",
        }),
    );
}

export function habitFormScreen(ctx: Context, id?: string): HTMLElement {
    const saved = ctx.store.current().habits.find((h) => h.id === id);
    const query = new URLSearchParams(location.hash.split("?")[1] ?? "");
    const draft = () =>
        newHabit({
            id: ctx.newId(),
            name: query.get("name") ?? "New habit",
            tinyVersion: "",
            anchor: "",
            startDate: ctx.day,
        });
    const habit = saved ?? draft();
    const section = h(
        "section",
        { class: "screen" },
        heading(saved ? "Edit habit" : "New habit"),
    );
    if (saved) {
        section.append(
            h(
                "p",
                { class: "empty" },
                "Changes to the type, targets, and repeat apply from today.",
            ),
        );
    }
    const form = h("form", { class: "habit-form" });
    form.append(
        field("Name", "name", saved ? saved.name : (query.get("name") ?? "")),
    );
    const type = h(
        "select",
        { name: "kind" },
        ...kinds.map((kind) => option(kind, kind, habit.kind === kind)),
    );
    form.append(
        h("label", {}, "Type", type),
        field("Unit", "unit", habit.unit),
    );
    const currentHabit = levelsEditor(form, habit);
    form.append(repeatFields(habit));
    appendPlanFields(form, ctx, habit);
    const next = h(
        "p",
        { class: "empty" },
        `Next: ${nextDue(habit, ctx.day, ctx.store.current().log[habit.id] ?? {}) ?? "—"}`,
    );
    form.append(
        next,
        h("button", { type: "submit", class: "btn btn-primary" }, "Save"),
    );
    form.addEventListener("submit", (event) => {
        event.preventDefault();
        saveForm(ctx, form, { habit: currentHabit(), saved, query });
    });
    section.append(form);
    return section;
}

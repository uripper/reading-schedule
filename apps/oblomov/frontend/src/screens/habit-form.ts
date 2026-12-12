/** Create and edit a habit: a form that explains itself, shows the recipe as it is typed, and points at mistakes. */
import {
    fileUnderPlan,
    linkBehavior,
    saveHabit,
} from "@oblomov/domain/app-state";
import { recipeOf } from "@oblomov/domain/chain";
import { newHabit } from "@oblomov/domain/habit";
import { settleKind } from "@oblomov/domain/levels";
import { nextDue } from "@oblomov/domain/schedule";
import type { Habit } from "@oblomov/domain/types";
import { applyEdit } from "@oblomov/domain/versions";
import type { Context } from "../context.ts";
import { button, h, heading, typedField } from "../dom.ts";
import { dayLabel } from "../ui/day-label.ts";
import { chosen, cueFields, detailFields, planField } from "./habit-details.ts";
import { levelsEditor, unitFor } from "./habit-levels.ts";
import { repeatFields } from "./habit-repeat.ts";
import { input, levelProblems, type Problem } from "./level-problems.ts";
import { readSchedule, valueOf } from "./repeat-reading.ts";

/** Everything the form shows, built once per screen. */
interface HabitForm {
    readonly ctx: Context;
    readonly form: HTMLFormElement;
    readonly current: () => Habit;
    readonly saved: Habit | undefined;
    readonly query: URLSearchParams;
}

function problemsWith(form: HTMLFormElement, habit: Habit): Problem[] {
    const found: Problem[] = [];
    if (!valueOf(form, "name").trim()) {
        found.push({ field: input(form, "name"), message: "Enter a name." });
    }
    found.push(...levelProblems(form, habit));
    const schedule = readSchedule(form);
    if (!schedule.ok) {
        found.push({ field: schedule.field, message: schedule.message });
    }
    return found;
}

function showProblems(form: HTMLFormElement, problems: Problem[]): void {
    for (const marked of form.querySelectorAll("[aria-invalid]")) {
        marked.removeAttribute("aria-invalid");
    }
    for (const { field } of problems) {
        field?.setAttribute("aria-invalid", "true");
    }
    const summary = form.querySelector(".field-error");
    if (summary) {
        summary.textContent = problems.map((p) => p.message).join(" ");
    }
    const first = problems[0]?.field;
    if (first instanceof HTMLElement) {
        first.focus();
    }
}

function habitFrom(view: HabitForm): Habit {
    const { form } = view;
    const habit = view.current();
    const schedule = readSchedule(form);
    return settleKind({
        ...habit,
        name: valueOf(form, "name").trim(),
        unit: unitFor(habit, valueOf(form, "unit")),
        schedule: schedule.ok ? schedule.schedule : habit.schedule,
        anchor: valueOf(form, "anchor").trim(),
        pearl: chosen(form, "pearl") === "annoyance",
        celebration: valueOf(form, "celebration").trim(),
        reminder: valueOf(form, "reminder") || null,
        color: chosen(form, "color"),
    });
}

function save(view: HabitForm): void {
    const { ctx, form, saved, query } = view;
    const problems = problemsWith(form, view.current());
    if (problems.length) {
        showProblems(form, problems);
        return;
    }
    const edited = habitFrom(view);
    const habit = saved ? applyEdit(saved, edited, ctx.day) : edited;
    ctx.store.commit((state) => saveHabit(state, habit));
    const [aspirationId, behaviorId] = query.get("from")?.split(":") ?? [];
    ctx.store.commit((state) =>
        aspirationId && behaviorId
            ? linkBehavior(state, {
                  aspirationId,
                  behaviorId,
                  habitId: habit.id,
              })
            : fileUnderPlan(state, {
                  habitId: habit.id,
                  planId: valueOf(form, "plan") || null,
                  newBehaviorId: ctx.newId(),
              }),
    );
    ctx.go(`/habit/${habit.id}`);
}

/** Keeps the recipe line and the next due day in step with what is typed. */
function preview(view: HabitForm): void {
    const { ctx, form } = view;
    const habit = habitFrom(view);
    const state = ctx.store.current();
    const tiny = valueOf(form, "level-0").trim() || habit.name;
    const [first, ...rest] = habit.levels;
    const line = form.querySelector(".recipe-preview");
    if (line && first) {
        line.textContent = recipeOf(
            { ...habit, levels: [{ ...first, label: tiny }, ...rest] },
            state.chains,
            state.habits,
        );
    }
    const next = form.querySelector(".next-due");
    const schedule = readSchedule(form);
    if (next && !schedule.ok) {
        next.textContent = schedule.message;
    } else if (next) {
        const due = nextDue(habit, ctx.day, state.log[habit.id] ?? {});
        next.textContent = `Next: ${due ? dayLabel(due, ctx.day) : "—"}`;
    }
}

function draftHabit(ctx: Context, name: string): Habit {
    const habit = newHabit({
        id: ctx.newId(),
        name: name || "New habit",
        tinyVersion: name,
        anchor:
            new URLSearchParams(location.hash.split("?")[1]).get("anchor") ??
            "",
        startDate: ctx.day,
    });
    return {
        ...habit,
        name,
        levels: [{ label: name, target: 1 }],
        color: "",
    };
}

/** Whether the form has unsaved changes; the tiny version copies the name until the user types their own. */
interface EditTracker {
    isChanged: boolean;
}

function trackEdits(view: HabitForm, isTinyTyped: boolean): EditTracker {
    const tracker: EditTracker = { isChanged: false };
    let isOwnTiny = isTinyTyped;
    const { form } = view;
    form.addEventListener("input", (event) => {
        tracker.isChanged = true;
        const target = event.target;
        if (!(target instanceof HTMLInputElement)) {
            preview(view);
            return;
        }
        if (target.name === "level-0") {
            isOwnTiny = target.value !== "";
        }
        const tiny = input(form, "level-0");
        if (target.name === "name" && tiny && !isOwnTiny) {
            tiny.value = target.value;
        }
        preview(view);
    });
    form.addEventListener("change", () => preview(view));
    form.addEventListener("submit", (event) => {
        event.preventDefault();
        tracker.isChanged = false;
        save(view);
    });
    return tracker;
}

function nameField(habit: Habit, isNew: boolean): HTMLElement {
    const name = typedField("Name", "name", {
        value: habit.name,
        type: "text",
        placeholder: "e.g. Floss",
    });
    if (isNew) {
        name.querySelector("input")?.setAttribute("autofocus", "");
    }
    return name;
}

function screenTop(saved: Habit | undefined): HTMLElement {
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
    return section;
}

function formEnd(view: HabitForm, tracker: EditTracker): HTMLElement[] {
    const { ctx, saved } = view;
    return [
        h("div", { class: "field-error", role: "alert" }),
        h(
            "div",
            { class: "action-row" },
            h("button", { type: "submit", class: "btn btn-primary" }, "Save"),
            button("Cancel", () => {
                tracker.isChanged = false;
                ctx.go(saved ? `/habit/${saved.id}` : "/today");
            }),
        ),
    ];
}

export function habitFormScreen(ctx: Context, id?: string): HTMLElement {
    const saved = ctx.store.current().habits.find((h) => h.id === id);
    const query = new URLSearchParams(location.hash.split("?")[1] ?? "");
    const habit = saved ?? draftHabit(ctx, query.get("name") ?? "");
    const section = screenTop(saved);
    const form = h("form", { class: "habit-form", novalidate: true });
    form.append(nameField(habit, !saved));
    const editor = levelsEditor(form, habit);
    const view: HabitForm = {
        ctx,
        form,
        current: () => editor.current(),
        saved,
        query,
    };
    form.append(
        editor.typeFields,
        cueFields(habit),
        editor.levelFields,
        repeatFields(habit),
    );
    const plan = planField(ctx.store.current().aspirations, habit.id);
    if (plan) {
        form.append(plan);
    }
    const tracker = trackEdits(
        view,
        Boolean(saved && habit.levels[0]?.label !== habit.name),
    );
    form.append(detailFields(habit), ...formEnd(view, tracker));
    ctx.guardLeaving(() => tracker.isChanged);
    preview(view);
    section.append(form);
    return section;
}

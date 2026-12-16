/** Today keeps the selected habit in view while its row moves down the list. */
import { check, saveHabit } from "@oblomov/domain/app-state";
import { recipeOf } from "@oblomov/domain/chain";
import { newHabit } from "@oblomov/domain/habit";
import { isFinished, levelReached } from "@oblomov/domain/progress";
import { isShown } from "@oblomov/domain/schedule";
import type { Habit } from "@oblomov/domain/types";
import type { Context } from "../context.ts";
import { button, h } from "../dom.ts";
import { commitProgress } from "../ui/amount.ts";
import { control, skipButton } from "../ui/control.ts";
import { ribbon } from "../ui/ribbon.ts";

function firstHabit(ctx: Context): HTMLElement {
    const anchor = h("input", {
        name: "anchor",
        placeholder: "pour my coffee",
        required: true,
        pattern: ".*\\S.*",
    });
    const tiny = h("input", {
        name: "tiny",
        placeholder: "read one line",
        required: true,
        pattern: ".*\\S.*",
    });
    const options = button("More options", () => {
        const query = new URLSearchParams({
            name: tiny.value,
            anchor: anchor.value,
        });
        ctx.go("/habit/edit?" + query.toString());
    });
    const form = h(
        "form",
        { class: "routine-body" },
        h("h2", {}, "Your first habit"),
        h(
            "p",
            {},
            "Pick something you already do each day. What could you do right after it?",
        ),
        h("label", {}, "After I…", anchor),
        h(
            "details",
            {},
            h("summary", {}, "Find an anchor"),
            h(
                "p",
                {},
                "Choose a moment you can recognize. For example, after breakfast or when you close your laptop.",
            ),
            h("p", {}, "After I pour my coffee, I will read one line."),
        ),
        h("label", {}, "I will…", tiny),
        h(
            "div",
            { class: "action-row" },
            h(
                "button",
                { type: "submit", class: "btn btn-primary" },
                "Save habit",
            ),
            options,
        ),
    );
    form.addEventListener("submit", (event) => {
        event.preventDefault();
        if (!tiny.value.trim() || !anchor.value.trim()) {
            return;
        }
        const habit = newHabit({
            id: ctx.newId(),
            name: tiny.value,
            tinyVersion: tiny.value,
            anchor: anchor.value,
            startDate: ctx.day,
        });
        ctx.focusedHabit = habit.id;
        ctx.store.commit((s) => saveHabit(s, habit));
    });
    return h("div", { class: "routine-focus" }, ribbon(ctx), form);
}

function checks(ctx: Context, habit: Habit): HTMLElement {
    const day = ctx.day;
    const input = { ctx, day, habit };
    const reached = levelReached(
        habit,
        ctx.store.current().log[habit.id]?.[day],
    );
    const log = (level: number | null) => {
        commitProgress(input, (s) =>
            check(s, { habitId: habit.id, day, level }),
        );
    };
    const done = reached >= 0;
    const panel = h(
        "div",
        { class: "routine-actions" },
        button(
            done ? "Undo habit" : "Done",
            () => log(done ? null : 0),
            done ? "btn" : "btn btn-primary",
        ),
    );
    if (!done || ctx.tinyDay === day || habit.levels.length < 2) {
        return panel;
    }

    panel.append(stretches(habit, reached, log));
    return panel;
}
function stretches(
    habit: Habit,
    reached: number,
    log: (level: number) => void,
) {
    const panel = h("div", { class: "routine-actions" });
    const next = habit.levels[reached + 1];
    if (reached > 0) {
        panel.append(
            h(
                "p",
                {},
                "Stretch logged ",
                h("strong", {}, habit.levels[reached]?.label),
            ),
            button("Undo stretch", () => log(reached - 1)),
        );
    }
    if (next) {
        panel.append(
            h(
                "p",
                {},
                reached ? "Next stretch" : "Optional stretch",
                h("strong", {}, next.label),
            ),
            button("Log stretch", () => log(reached + 1)),
        );
    }
    if (habit.levels.length > 2) {
        const select = h(
            "select",
            { "aria-label": "Choose a stretch" },
            ...habit.levels
                .slice(1)
                .map((l, i) => h("option", { value: i + 1 }, l.label)),
        );
        select.value = String(next ? reached + 1 : reached);
        panel.append(
            h(
                "details",
                {},
                h("summary", {}, "Stretch options"),
                select,
                button("Save stretch", () => log(Number(select.value))),
            ),
        );
    }
    return panel;
}

function selected(
    ctx: Context,
    habit: Habit,
    next: Habit | undefined,
): HTMLElement {
    const state = ctx.store.current();
    const input = { ctx, habit, day: ctx.day };
    const log = state.log[habit.id] ?? {};
    const skipped = log[ctx.day]?.skipped;
    const done = isFinished(habit, log, ctx.day);
    const body = h(
        "div",
        { class: "routine-body" },
        h("h2", { tabindex: -1 }, habit.name),
        h("p", {}, recipeOf(habit, state.chains, state.habits)),
        done ? h("strong", {}, "Done today") : null,
    );
    function showControl() {
        if (skipped) {
            body.append(skipButton(input));
        } else if (ctx.tinyDay === ctx.day && done && habit.kind !== "check") {
            body.append(
                button("View habit", () => ctx.go("/habit/" + habit.id)),
            );
        } else {
            body.append(
                habit.kind === "check" ? checks(ctx, habit) : control(input),
            );
        }
    }
    showControl();
    const actions = h("div", { class: "action-row" });
    if (next) {
        actions.append(
            button(
                "Next habit",
                () => {
                    ctx.focusedHabit = next.id;
                    ctx.refresh();
                },
                done ? "btn btn-primary" : "btn",
            ),
        );
    }
    const more = h(
        "details",
        {},
        h("summary", {}, "More"),
        button("Edit habit", () =>
            ctx.go("/habit/edit?id=" + encodeURIComponent(habit.id)),
        ),
        button("View history", () => ctx.go("/habit/" + habit.id)),
    );
    if (!done && !skipped) {
        more.append(skipButton(input));
    }
    actions.append(more);
    body.append(actions);
    return h("div", { class: "routine-focus" }, ribbon(ctx, habit), body);
}

export function routine(ctx: Context): HTMLElement | null {
    const state = ctx.store.current();
    if (!state.habits.length) {
        return firstHabit(ctx);
    }
    const due = state.habits.filter(
        (habit) =>
            !habit.archived &&
            isShown(habit, ctx.day, state.log[habit.id] ?? {}),
    );
    const remaining = (habit: Habit) =>
        !isFinished(habit, state.log[habit.id] ?? {}, ctx.day) &&
        !state.log[habit.id]?.[ctx.day]?.skipped;
    const active =
        due.find((item) => item.id === ctx.focusedHabit) ??
        due.find(remaining) ??
        due[0];
    if (!active) {
        return null;
    }
    ctx.focusedHabit = active.id;
    const i = due.indexOf(active);
    const next = [...due.slice(i + 1), ...due.slice(0, i)].find(remaining);
    const tiny = h("input", {
        type: "checkbox",
        id: "tiny-only",
        "data-key": "tiny-only",
        checked: ctx.tinyDay === ctx.day,
    });
    tiny.onchange = () => {
        ctx.tinyDay = tiny.checked ? ctx.day : null;
        ctx.refresh();
    };
    return h(
        "div",
        { class: "routine" },
        selected(ctx, active, next),
        due.some((item) => item.levels.length > 1)
            ? h("label", {}, tiny, "Tiny only today")
            : null,
    );
}

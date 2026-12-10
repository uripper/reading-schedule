/** A habit's recipe, history, daily log, and management actions. */
import {
    deleteHabit,
    moveToTop,
    rehearse,
    saveHabit,
} from "@oblomov/domain/app-state";
import { anchorFor, recipe } from "@oblomov/domain/chain";
import { range, shift } from "@oblomov/domain/dates";
import { levelOn } from "@oblomov/domain/progress";
import { nextDue } from "@oblomov/domain/schedule";
import { completionRate, needsCheck } from "@oblomov/domain/stats";
import { streaks } from "@oblomov/domain/streak";
import type { Habit } from "@oblomov/domain/types";
import type { Context } from "../context.ts";
import { button, h, heading } from "../dom.ts";
import { control, skipButton } from "../ui/control.ts";

function heatmap(
    ctx: Context,
    habit: Habit,
    choose: (day: string) => void,
): HTMLElement {
    const log = ctx.store.current().log[habit.id] ?? {};
    const map = h("div", {
        class: "heatmap",
        "aria-label": "16 weeks of habit history",
    });
    for (const day of range(shift(ctx.day, -111), ctx.day)) {
        let state = "missed";
        if (log[day]?.skipped) {
            state = "skipped";
        } else if (levelOn(habit, log, day) >= 0) {
            state = "done";
        }
        map.append(
            button(day.slice(5), () => choose(day), `heatmap-day ${state}`),
        );
    }
    return map;
}

function troubleshoot(ctx: Context, habit: Habit): HTMLElement {
    const card = h(
        "section",
        { class: "item" },
        h("h2", { class: "section-heading" }, "What got in the way?"),
    );
    card.append(
        button("Forgot → change the anchor", () =>
            ctx.go(`/habit/edit?id=${habit.id}`),
        ),
        button("Too hard → make the tiny version smaller", () =>
            ctx.go(`/habit/edit?id=${habit.id}`),
        ),
        button("Don't want it → archive", () =>
            ctx.store.commit((s) => saveHabit(s, { ...habit, archived: true })),
        ),
    );
    return card;
}

const reminderLabel = (habit: Habit): string =>
    habit.reminder ? ` · Reminder ${habit.reminder}` : "";

export function habitScreen(ctx: Context, id: string): HTMLElement {
    const state = ctx.store.current();
    const habit = state.habits.find((h) => h.id === id);
    if (!habit) {
        return h(
            "section",
            { class: "screen" },
            heading("Habit"),
            h("p", {}, "Habit not found."),
        );
    }
    return habitDetails(ctx, habit);
}

function habitDetails(ctx: Context, habit: Habit): HTMLElement {
    const state = ctx.store.current();
    const id = habit.id;
    const log = state.log[id] ?? {};
    const streak = streaks(habit, log, ctx.day);
    const section = h("section", { class: "screen" }, heading(habit.name));
    const due = nextDue(habit, ctx.day, log);
    section.append(
        h("p", {}, `Next: ${due ?? "—"}${reminderLabel(habit)}`),
        button("Edit", () => ctx.go(`/habit/edit?id=${id}`)),
    );
    section.append(
        h(
            "section",
            { class: "item" },
            h("h2", { class: "section-heading" }, "Recipe"),
            h(
                "p",
                {},
                recipe(
                    anchorFor(habit, state.chains, state.habits),
                    habit.levels[0]?.label ?? habit.name,
                ),
            ),
            h("p", {}, habit.celebration),
        ),
    );
    if (needsCheck(habit, log, ctx.day)) {
        section.append(troubleshoot(ctx, habit));
    }
    section.append(
        h(
            "div",
            { class: "stat-grid" },
            h("div", { class: "item" }, `${streak.current} current streak`),
            h("div", { class: "item" }, `${streak.best} best streak`),
            h(
                "div",
                { class: "item" },
                `${Math.round(100 * completionRate(habit, log, { today: ctx.day }))}% rate`,
            ),
        ),
    );
    const selected = { day: ctx.day };
    const logSection = h("section", { class: "item" });
    const renderLog = () => {
        logSection.replaceChildren(
            h("h2", { class: "section-heading" }, "Log a day"),
            h(
                "div",
                { class: "action-row" },
                button("Previous day", () => {
                    selected.day = shift(selected.day, -1);
                    renderLog();
                }),
                h("span", {}, selected.day),
                button("Next day", () => {
                    selected.day = shift(selected.day, 1);
                    renderLog();
                }),
            ),
            control({ ctx, habit, day: selected.day }),
            skipButton({ ctx, habit, day: selected.day }),
        );
    };
    section.append(
        h("h2", { class: "section-heading" }, "History"),
        heatmap(ctx, habit, (day) => {
            selected.day = day;
            renderLog();
            logSection.scrollIntoView();
        }),
    );
    renderLog();
    section.append(logSection);
    section.append(h("h2", { class: "section-heading" }, "Levels"));
    for (const [index, level] of habit.levels.entries()) {
        section.append(
            h(
                "p",
                { class: "list-row" },
                `${index === 0 ? "Tiny" : `Stretch ${index}`} · ${level.label}`,
            ),
        );
    }
    section.append(
        button(`Rehearse · ${habit.rehearsals}/7`, () => {
            ctx.store.commit((s) => rehearse(s, id));
            ctx.announce("Practiced once.");
        }),
    );
    section.append(
        button("Move to top", () => ctx.store.commit((s) => moveToTop(s, id))),
    );
    const archiveLabel = habit.archived ? "Unarchive" : "Archive";
    section.append(
        button(archiveLabel, () =>
            ctx.store.commit((s) =>
                saveHabit(s, { ...habit, archived: !habit.archived }),
            ),
        ),
    );
    section.append(
        button(
            "Delete habit",
            () =>
                ctx.confirm("Delete this habit and its history?", () => {
                    ctx.store.commit((s) => deleteHabit(s, id));
                    ctx.go("/today");
                }),
            "btn btn-danger",
        ),
    );
    return section;
}

/** A habit's recipe, history, daily log, and management actions. */
import {
    deleteHabit,
    moveToTop,
    rehearse,
    saveHabit,
} from "@oblomov/domain/app-state";
import { anchorFor, recipe } from "@oblomov/domain/chain";
import { range, shift } from "@oblomov/domain/dates";
import { levelKind } from "@oblomov/domain/levels";
import { levelOn } from "@oblomov/domain/progress";
import { isScheduled, nextDue } from "@oblomov/domain/schedule";
import { completionRate, needsCheck, rateDays } from "@oblomov/domain/stats";
import { streaks } from "@oblomov/domain/streak";
import type { DateKey, Habit } from "@oblomov/domain/types";
import type { Context } from "../context.ts";
import { button, explained, h, heading } from "../dom.ts";
import { control, skipButton } from "../ui/control.ts";
import { dayLabel } from "../ui/day-label.ts";
import { statTile } from "../ui/stat-tile.ts";
import { plural } from "../ui/words.ts";

/** How a history square reads: done, skipped, missed, or not due that day. */
function dayState(ctx: Context, habit: Habit, day: DateKey): string {
    const log = ctx.store.current().log[habit.id] ?? {};
    if (log[day]?.skipped) {
        return "skipped";
    }
    if (!isScheduled(habit, day)) {
        return "not due";
    }
    return levelOn(habit, log, day) >= 0 ? "done" : "missed";
}

function heatmap(
    ctx: Context,
    habit: Habit,
    choose: (day: string) => void,
): HTMLElement {
    const map = h("div", {
        class: "heatmap",
        "aria-label": "16 weeks of habit history",
    });
    const first = shift(ctx.day, -111);
    for (const day of range(
        habit.startDate > first ? habit.startDate : first,
        ctx.day,
    )) {
        const state = dayState(ctx, habit, day);
        const square = button(
            day.slice(5),
            () => choose(day),
            `heatmap-day ${state.replace(" ", "-")}`,
        );
        square.setAttribute(
            "aria-label",
            `${dayLabel(day, ctx.day)}: ${state}`,
        );
        map.append(square);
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
        button("Forgot: change the cue", () =>
            ctx.go(`/habit/edit?id=${habit.id}`),
        ),
        button("Too hard: make the tiny version smaller", () =>
            ctx.go(`/habit/edit?id=${habit.id}`),
        ),
        button("Don't want it: archive", () =>
            ctx.store.commit((s) => saveHabit(s, { ...habit, archived: true })),
        ),
    );
    return card;
}

const reminderLabel = (habit: Habit): string =>
    habit.reminder ? ` · Reminder ${habit.reminder}` : "";

/** The habit to show, and the day its log is on (today unless one was chosen; never after today). */
export interface HabitPage {
    readonly id: string;
    readonly day: DateKey | undefined;
}

export function habitScreen(ctx: Context, page: HabitPage): HTMLElement {
    const state = ctx.store.current();
    const habit = state.habits.find((h) => h.id === page.id);
    if (!habit) {
        return h(
            "section",
            { class: "screen" },
            heading("Habit"),
            h("p", {}, "Habit not found."),
        );
    }
    const day = page.day && page.day < ctx.day ? page.day : ctx.day;
    return habitDetails(ctx, habit, day);
}

/** Step back or forward through days to log one; the day lives in the route so it survives every redraw. */
function logSection(ctx: Context, habit: Habit, day: DateKey): HTMLElement {
    const goTo = (to: DateKey) => ctx.go(`/habit/${habit.id}?day=${to}`);
    const next = button("Next day", () => goTo(shift(day, 1)));
    next.disabled = day >= ctx.day;
    return h(
        "section",
        { class: "item log-day" },
        h("h2", { class: "section-heading" }, "Log a day"),
        h(
            "div",
            { class: "action-row" },
            button("Previous day", () => goTo(shift(day, -1))),
            h("span", {}, dayLabel(day, ctx.day)),
            next,
        ),
        control({ ctx, habit, day }),
        explained(
            skipButton({ ctx, habit, day }),
            "A day off. Won't affect the streak.",
        ),
    );
}

function recipeSection(ctx: Context, habit: Habit): HTMLElement {
    const state = ctx.store.current();
    return h(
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
        habit.celebration && h("p", {}, `Celebrate: ${habit.celebration}`),
    );
}

function statGrid(ctx: Context, habit: Habit): HTMLElement {
    const log = ctx.store.current().log[habit.id] ?? {};
    const streak = streaks(habit, log, ctx.day);
    const days = rateDays(habit);
    const rate = Math.round(
        100 * completionRate(habit, log, { today: ctx.day, days }),
    );
    return h(
        "div",
        { class: "stat-grid" },
        statTile(plural(streak.current, streak.unit), "Streak"),
        statTile(plural(streak.best, streak.unit), "Best streak"),
        statTile(`${rate}%`, `Done, last ${days} days`),
    );
}

function historySection(
    ctx: Context,
    habit: Habit,
    day: DateKey,
): HTMLElement[] {
    return [
        h("h2", { class: "section-heading" }, "History"),
        heatmap(ctx, habit, (chosen) => {
            ctx.go(`/habit/${habit.id}?day=${chosen}`);
            document.querySelector(".log-day")?.scrollIntoView();
        }),
        h(
            "p",
            { class: "chart-key" },
            ...["done", "missed", "skipped", "not-due"].map((state) =>
                h(
                    "span",
                    { class: "key-item" },
                    h("span", {
                        class: `key-swatch ${state}`,
                        "aria-hidden": "true",
                    }),
                    state === "not-due"
                        ? "Not due"
                        : `${state[0]?.toUpperCase()}${state.slice(1)}`,
                ),
            ),
        ),
        logSection(ctx, habit, day),
    ];
}

/** A measured level's target in its unit ("5 min", "10 push-ups"); nothing for a ticked level. */
function levelTarget(habit: Habit, index: number): string {
    const target = habit.levels[index]?.target ?? 0;
    switch (levelKind(habit, index)) {
        case "check":
            return "";
        case "timer":
            return `${target} min`;
        case "limit":
            return `at most ${target} ${habit.unit}`.trim();
        case "count":
            return `${target} ${habit.unit}`.trim();
    }
}

function levelsSection(habit: Habit): HTMLElement[] {
    const rows = habit.levels.map((level, index) =>
        h(
            "p",
            { class: "list-row" },
            [
                index === 0 ? "Tiny" : `Stretch ${index}`,
                level.label,
                levelTarget(habit, index),
            ]
                .filter(Boolean)
                .join(" · "),
        ),
    );
    const note =
        habit.levels.length > 1 &&
        h(
            "p",
            { class: "empty" },
            "Stretches are optional. The tiny version always counts.",
        );
    return [
        h("h2", { class: "section-heading" }, "Levels"),
        ...rows,
        note || h("span", {}),
    ];
}

function actions(ctx: Context, habit: Habit): HTMLElement[] {
    const id = habit.id;
    return [
        explained(
            button(`Rehearse · ${habit.rehearsals}/7`, () => {
                ctx.store.commit((s) => rehearse(s, id));
                ctx.announce("Practiced once.");
            }),
            "Practice cue, habit, and celebration seven times.",
        ),
        explained(
            button("Move to top", () =>
                ctx.store.commit((s) => moveToTop(s, id)),
            ),
            "First in its group on Today.",
        ),
        explained(
            button(habit.archived ? "Unarchive" : "Archive", () =>
                ctx.store.commit((s) =>
                    saveHabit(s, { ...habit, archived: !habit.archived }),
                ),
            ),
            "Hides it from Today. History stays.",
        ),
        button(
            "Delete habit",
            () =>
                ctx.confirm(
                    "Delete this habit and its history?",
                    () => {
                        ctx.store.commit((s) => deleteHabit(s, id));
                        ctx.go("/today");
                    },
                    "Delete",
                ),
            "btn btn-danger",
        ),
    ];
}

function habitDetails(ctx: Context, habit: Habit, day: DateKey): HTMLElement {
    const log = ctx.store.current().log[habit.id] ?? {};
    const due = nextDue(habit, ctx.day, log);
    const section = h(
        "section",
        { class: "screen" },
        button("Back to Today", () => ctx.go("/today"), "btn btn-quiet"),
        heading(habit.name),
        h(
            "p",
            {},
            `Next: ${due ? dayLabel(due, ctx.day) : "—"}${reminderLabel(habit)}`,
        ),
        button("Edit", () => ctx.go(`/habit/edit?id=${habit.id}`)),
        recipeSection(ctx, habit),
    );
    if (needsCheck(habit, log, ctx.day)) {
        section.append(troubleshoot(ctx, habit));
    }
    section.append(
        statGrid(ctx, habit),
        ...historySection(ctx, habit, day),
        ...levelsSection(habit),
        ...actions(ctx, habit),
    );
    return section;
}

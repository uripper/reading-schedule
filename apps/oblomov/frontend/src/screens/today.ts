/** Due habits, running timers, chains, plans, and habits due later. */
import { collapse, tickStep } from "@oblomov/domain/app-state";
import { anchorFor, recipe, stepLabel } from "@oblomov/domain/chain";
import { byPlan } from "@oblomov/domain/plans";
import { isFinished, levelOn } from "@oblomov/domain/progress";
import { isShown, nextDue } from "@oblomov/domain/schedule";
import { dayProgress, needsCheck } from "@oblomov/domain/stats";
import { periodProgress, streaks } from "@oblomov/domain/streak";
import type { Chain, Habit, Step } from "@oblomov/domain/types";
import type { Context } from "../context.ts";
import { button, h, heading } from "../dom.ts";
import { control } from "../ui/control.ts";
import { dayLabel } from "../ui/day-label.ts";
import { stopTimerOrAsk } from "../ui/timer-control.ts";

function badges(ctx: Context, habit: Habit): HTMLElement {
    const log = ctx.store.current().log[habit.id] ?? {};
    const level = levelOn(habit, log, ctx.day);
    const badges = h("div", { class: "habit-badges" });
    const streak = streaks(habit, log, ctx.day);
    if (streak.current) {
        badges.append(
            h(
                "span",
                { class: "chip" },
                `${streak.current}${streak.unit[0]} streak`,
            ),
        );
    }
    const period = periodProgress(habit, log, ctx.day);
    if (period) {
        badges.append(
            h(
                "span",
                { class: "chip" },
                `${period.done}/${period.times} this ${period.unit}`,
            ),
        );
    }
    if (level > 0) {
        badges.append(h("span", { class: "chip" }, `Level ${level + 1}`));
    }
    if (needsCheck(habit, log, ctx.day)) {
        badges.append(h("span", { class: "chip" }, "Missed 2 of 3"));
    }
    if (log[ctx.day]?.skipped) {
        badges.append(h("span", { class: "chip" }, "Skipped"));
    }
    return badges;
}

function card(ctx: Context, habit: Habit): HTMLElement {
    const card = h("article", { class: "item habit-card" });
    if (isFinished(habit, ctx.store.current().log[habit.id] ?? {}, ctx.day)) {
        card.classList.add("is-finished");
        if (/^#[0-9a-f]{6}$/iu.test(habit.color)) {
            card.style.setProperty("--habit-color", habit.color);
        }
    }
    const details = h(
        "div",
        { class: "habit-details" },
        button(
            habit.name,
            () => ctx.go(`/habit/${habit.id}`),
            "btn btn-quiet btn-heading",
        ),
    );
    const state = ctx.store.current();
    const sentence = recipe(
        anchorFor(habit, state.chains, state.habits),
        habit.levels[0]?.label ?? habit.name,
    );
    if (sentence) {
        details.append(
            h(
                "p",
                { class: "habit-recipe" },
                `${habit.pearl ? "◆ " : ""}${sentence}`,
            ),
        );
    }
    details.append(badges(ctx, habit));
    card.append(
        details,
        h(
            "div",
            { class: "habit-card-actions" },
            control({ ctx, habit, day: ctx.day }),
        ),
    );
    return card;
}

function group(
    ctx: Context,
    input: { id: string; title: string; habits: Habit[] },
): HTMLElement {
    const { id, title, habits } = input;
    const state = ctx.store.current();
    const finished = habits.every((habit) =>
        isFinished(habit, state.log[habit.id] ?? {}, ctx.day),
    );
    if (ctx.groupCompletion.get(id) === false && finished) {
        ctx.peekGroups.add(id);
    }
    ctx.groupCompletion.set(id, finished);
    const folded = state.collapsed.includes(id);
    const open = ctx.peekGroups.has(id) || (!folded && !finished);
    const done = habits.filter((habit) =>
        isFinished(habit, state.log[habit.id] ?? {}, ctx.day),
    ).length;
    const section = h("section", { class: "habit-group" });
    const toggle = button(
        `${title}  ${done}/${habits.length}  ${open ? "⌃" : "⌄"}`,
        () => {
            if (finished) {
                if (open) {
                    ctx.peekGroups.delete(id);
                } else {
                    ctx.peekGroups.add(id);
                }
                ctx.refresh();
            } else {
                ctx.store.commit((s) => collapse(s, { groupId: id, on: open }));
            }
        },
        "btn btn-quiet btn-heading group-toggle",
    );
    toggle.setAttribute("aria-expanded", String(open));
    toggle.setAttribute(
        "aria-label",
        `${title}, ${done} of ${habits.length} done`,
    );
    section.append(toggle);
    if (open) {
        const sorted = habits.toSorted(
            (a, b) =>
                Number(isFinished(a, state.log[a.id] ?? {}, ctx.day)) -
                Number(isFinished(b, state.log[b.id] ?? {}, ctx.day)),
        );
        section.append(...sorted.map((habit) => card(ctx, habit)));
    }
    return section;
}

function stepView(ctx: Context, step: Step): HTMLElement {
    const state = ctx.store.current();
    if (step.type === "note") {
        const checked = state.doneSteps[ctx.day]?.includes(step.id) ?? false;
        return h(
            "button",
            {
                class: "btn",
                type: "button",
                "aria-pressed": String(checked),
                "data-key": `step-${step.id}`,
                onclick: () =>
                    ctx.store.commit((s) =>
                        tickStep(s, { day: ctx.day, stepId: step.id }),
                    ),
            },
            h("span", { "aria-hidden": "true" }, checked ? "✓ " : "○ "),
            step.text,
        );
    }
    const habit = state.habits.find((h) => h.id === step.habitId);
    if (
        habit &&
        !habit.archived &&
        isShown(habit, ctx.day, state.log[habit.id] ?? {})
    ) {
        return card(ctx, habit);
    }
    return h("p", {}, stepLabel(step, state.habits));
}

function chain(ctx: Context, item: Chain): HTMLElement {
    return h(
        "section",
        { class: "habit-group" },
        button(
            item.name,
            () => ctx.go(`/chain/${item.id}`),
            "btn btn-quiet btn-heading",
        ),
        h(
            "div",
            { class: "chain-steps" },
            ...item.steps.map((step) => stepView(ctx, step)),
        ),
    );
}

function timers(ctx: Context): HTMLElement[] {
    const state = ctx.store.current();
    return Object.keys(state.timers).flatMap((id) => {
        const habit = state.habits.find((h) => h.id === id);
        if (!habit) {
            return [];
        }
        const stop = button("Stop", () =>
            stopTimerOrAsk({ ctx, habit, day: ctx.day }),
        );
        stop.setAttribute("aria-label", `Stop ${habit.name} timer`);
        return [h("div", { class: "timer-bar" }, habit.name, stop)];
    });
}

function planGroups(ctx: Context): HTMLElement[] {
    const state = ctx.store.current();
    const inChain = new Set(
        state.chains.flatMap((c) =>
            c.steps.flatMap((step) =>
                step.type === "habit" ? [step.habitId] : [],
            ),
        ),
    );
    const active = state.habits.filter(
        (habit) =>
            !habit.archived &&
            !inChain.has(habit.id) &&
            isShown(habit, ctx.day, state.log[habit.id] ?? {}),
    );
    return byPlan(active, state.aspirations).map((item) =>
        group(ctx, {
            id: item.plan?.id ?? "none",
            title: item.plan?.text ?? "No plan",
            habits: item.habits,
        }),
    );
}

function nextDueLabel(ctx: Context, habit: Habit): string {
    const due = nextDue(
        habit,
        ctx.day,
        ctx.store.current().log[habit.id] ?? {},
    );
    return due ? dayLabel(due, ctx.day) : "—";
}

function laterGroup(ctx: Context): HTMLElement | null {
    const state = ctx.store.current();
    const later = state.habits.filter(
        (habit) =>
            !habit.archived &&
            !isShown(habit, ctx.day, state.log[habit.id] ?? {}),
    );
    if (!later.length) {
        return null;
    }
    return h(
        "details",
        { class: "habit-group" },
        h("summary", {}, `Not today · ${later.length}`),
        ...later.map((habit) =>
            h("p", {}, `${habit.name} · Next: ${nextDueLabel(ctx, habit)}`),
        ),
    );
}

export function todayScreen(ctx: Context): HTMLElement {
    const state = ctx.store.current();
    const progress = dayProgress(state.habits, state.log, ctx.day);
    const section = h("section", { class: "screen today" }, heading("Today"));
    section.append(
        h(
            "p",
            { class: "progress-label" },
            `${progress.done}/${progress.due} done`,
        ),
    );
    section.append(
        h("progress", {
            max: Math.max(1, progress.due),
            value: progress.done,
            "aria-label": "Today's progress",
        }),
    );
    section.append(...timers(ctx));
    section.append(...state.chains.map((item) => chain(ctx, item)));
    section.append(...planGroups(ctx));
    const later = laterGroup(ctx);
    if (later) {
        section.append(later);
    }
    if (!state.habits.length) {
        section.append(h("p", { class: "empty" }, "No habits yet."));
    }
    section.append(
        button("Add a habit", () => ctx.go("/habit/edit"), "btn btn-primary"),
    );
    return section;
}

/** The top of Today: the date and how much is done, then a bar for each running timer. */
import { fromKey } from "@oblomov/domain/dates";
import { dayProgress } from "@oblomov/domain/stats";
import type { Context } from "../context.ts";
import { button, h } from "../dom.ts";
import { runningTime, stopTimerOrAsk } from "../ui/timer-control.ts";

export function timers(ctx: Context): HTMLElement[] {
    const state = ctx.store.current();
    return Object.entries(state.timers).flatMap(([id, startedAt]) => {
        const habit = state.habits.find((h) => h.id === id);
        if (!habit) {
            return [];
        }
        const stop = button("Stop", () =>
            stopTimerOrAsk({ ctx, habit, day: ctx.day }),
        );
        stop.setAttribute("aria-label", `Stop ${habit.name} timer`);
        const logged = state.log[habit.id]?.[ctx.day]?.value ?? 0;
        return [
            h(
                "div",
                { class: "timer-bar" },
                h("span", {}, habit.name),
                runningTime(startedAt, logged),
                stop,
            ),
        ];
    });
}

export function summary(ctx: Context): HTMLElement[] {
    const state = ctx.store.current();
    const progress = dayProgress(state.habits, state.log, ctx.day);
    const date = fromKey(ctx.day).toLocaleDateString(undefined, {
        weekday: "long",
        month: "long",
        day: "numeric",
    });
    if (!progress.due) {
        return [h("p", { class: "today-summary" }, date)];
    }
    return [
        h(
            "p",
            { class: "today-summary" },
            h("span", {}, date),
            h("span", {}, `${progress.done}/${progress.due} done`),
        ),
        h("progress", {
            max: progress.due,
            value: progress.done,
            "aria-label": "Today's progress",
        }),
    ];
}

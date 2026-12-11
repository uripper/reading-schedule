/** The chips under a habit on Today: streak, progress this period, stretch reached, and a nudge after misses. */
import { needsCheck } from "@oblomov/domain/stats";
import { periodProgress, streaks } from "@oblomov/domain/streak";
import type { Habit } from "@oblomov/domain/types";
import type { Context } from "../context.ts";
import { h } from "../dom.ts";
import { plural } from "../ui/words.ts";

export function badges(ctx: Context, habit: Habit): HTMLElement {
    const log = ctx.store.current().log[habit.id] ?? {};
    const badges = h("div", { class: "habit-badges" });
    const streak = streaks(habit, log, ctx.day);
    if (streak.current) {
        badges.append(
            h(
                "span",
                { class: "chip" },
                `Streak: ${plural(streak.current, streak.unit)}`,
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
    if (needsCheck(habit, log, ctx.day)) {
        badges.append(
            h(
                "button",
                {
                    class: "chip chip-action",
                    type: "button",
                    "aria-label": `Missed 2 of the last 3. Get help with ${habit.name}`,
                    onclick: () => ctx.go(`/habit/${habit.id}`),
                },
                "Missed 2 of 3",
            ),
        );
    }
    if (log[ctx.day]?.skipped) {
        badges.append(h("span", { class: "chip" }, "Skipped"));
    }
    return badges;
}

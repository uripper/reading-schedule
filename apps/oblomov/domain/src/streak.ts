import { monthStart, range } from "./dates.ts";
import { countsOn, doneOn } from "./progress.ts";
import { isDue, isFlexible, isMonthly, periodStart } from "./schedule.ts";
import type { DateKey, Habit, HabitLog } from "./types.ts";

export type Streaks = {
    current: number;
    best: number;
    unit: "day" | "week" | "month";
};

/**
 * Walks periods oldest → newest. The last period (today / this week) only
 * extends a streak; it never breaks it, because it is still in progress.
 */
function walk(results: boolean[]): { current: number; best: number } {
    let run = 0;
    let best = 0;
    for (const [i, ok] of results.entries()) {
        const inProgress = i === results.length - 1;
        if (ok) {
            run++;
        } else if (!inProgress) {
            run = 0;
        }
        best = Math.max(best, run);
    }
    return { current: run, best };
}

/** Weeks or months whose goal was met. */
function goalStreaks(habit: Habit, log: HabitLog, today: DateKey): Streaks {
    const { schedule } = habit;
    if (!isFlexible(schedule)) {
        return { current: 0, best: 0, unit: "day" };
    }
    const periods = new Map<DateKey, { done: number; open: number }>();
    for (const d of range(habit.startDate, today)) {
        const p = periodStart(schedule, d);
        const sofar = periods.get(p) ?? { done: 0, open: 0 };
        periods.set(p, {
            done: sofar.done + (doneOn(habit, log, d) ? 1 : 0),
            open: sofar.open + (log[d]?.skipped ? 0 : 1),
        });
    }
    // A period skipped from end to end counts neither for nor against; the current one always stays.
    const current = periodStart(schedule, today);
    const judged = [...periods].filter(([p, n]) => p === current || n.open > 0);
    return {
        ...walk(judged.map(([, n]) => n.done >= schedule.times)),
        unit: schedule.type === "weekly" ? "week" : "month",
    };
}

/** A month counts when every one of its days was done. This month is in progress. */
function monthStreaks(
    habit: Habit,
    log: HabitLog,
    {
        scheduled,
        today,
    }: { readonly scheduled: DateKey[]; readonly today: DateKey },
): Streaks {
    const months = new Map<DateKey, boolean>();
    for (const d of scheduled) {
        const m = monthStart(d);
        const sofar = months.get(m) ?? true;
        months.set(m, sofar && countsOn(habit, log, { day: d, today }));
    }
    if (!months.has(monthStart(today))) {
        months.set(monthStart(today), false);
    }
    return { ...walk([...months.values()]), unit: "month" };
}

export function streaks(habit: Habit, log: HabitLog, today: DateKey): Streaks {
    if (isFlexible(habit.schedule)) {
        return goalStreaks(habit, log, today);
    }
    const scheduled = range(habit.startDate, today).filter((d) =>
        isDue(habit, d, log),
    );
    if (isMonthly(habit.schedule)) {
        return monthStreaks(habit, log, { scheduled, today });
    }
    const results = scheduled.map((d) =>
        countsOn(habit, log, { day: d, today }),
    );
    // If today isn't scheduled, the last result is a real past day and may break the run.
    if (scheduled.at(-1) !== today) {
        results.push(false);
    }
    return { ...walk(results), unit: "day" };
}

/** Progress on a weekly or monthly goal so far, or null for other repeats. */
export function periodProgress(habit: Habit, log: HabitLog, today: DateKey) {
    const s = habit.schedule;
    if (!isFlexible(s)) {
        return null;
    }
    const done = range(periodStart(s, today), today).filter((d) =>
        doneOn(habit, log, d),
    ).length;
    return {
        done,
        times: s.times,
        unit: s.type === "weekly" ? ("week" as const) : ("month" as const),
    };
}

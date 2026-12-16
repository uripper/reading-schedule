import { range, shift } from "./dates.ts";
import { countsOn, doneOn } from "./progress.ts";
import { isDue, isFlexible, isSparse, periodStart } from "./schedule.ts";
import type { DateKey, Habit, HabitLog, Log } from "./types.ts";
import { asOf } from "./versions.ts";

/** The `days` days ending today. */
export interface RateWindow {
    readonly today: DateKey;
    readonly days: number;
}

const windowDays = (habit: Habit, log: HabitLog, { today, days }: RateWindow) =>
    range(shift(today, -(days - 1)), today).filter((d) => isDue(habit, d, log));

/** Weekly or monthly goals: each period scores done/times (max 1). The current one counts only once its goal is met. */
function flexibleRate(
    habit: Habit,
    log: HabitLog,
    { today, days }: RateWindow,
) {
    const s = habit.schedule;
    if (!isFlexible(s)) {
        return 0;
    }
    const periods = new Map<DateKey, number>();
    // Whole periods, so one that began before the window keeps what was done in it.
    const dueDays = range(
        periodStart(s, shift(today, -(days - 1))),
        today,
    ).filter((d) => isDue(habit, d, log));
    for (const d of dueDays) {
        const p = periodStart(s, d);
        periods.set(p, (periods.get(p) ?? 0) + (doneOn(habit, log, d) ? 1 : 0));
    }
    const current = periodStart(s, today);
    const scored = [...periods]
        .filter(([p, n]) => p !== current || n >= s.times)
        .map(([, n]) => Math.min(n, s.times) / s.times);
    return scored.length
        ? scored.reduce((a, b) => a + b, 0) / scored.length
        : 0;
}

/** Days a rate covers. A monthly habit's 30 days may hold one day or none, so it covers a year. */
export const rateDays = (habit: Habit) => (isSparse(habit.schedule) ? 365 : 30);

/** Share of due days done; `days` defaults to the habit's `rateDays`. */
export function completionRate(
    habit: Habit,
    log: HabitLog,
    {
        today,
        days = rateDays(habit),
    }: { readonly today: DateKey; readonly days?: number },
): number {
    if (isFlexible(habit.schedule)) {
        return flexibleRate(habit, log, { today, days });
    }
    // Today counts only once it's done (and never for limits, which aren't kept until the day ends).
    const scheduled = windowDays(habit, log, { today, days }).filter(
        (d) => d !== today || countsOn(habit, log, { day: d, today }),
    );
    if (!scheduled.length) {
        return 0;
    }
    return (
        scheduled.filter((d) => countsOn(habit, log, { day: d, today }))
            .length / scheduled.length
    );
}

/** Due on this exact day. A weekly or monthly goal can be done any day, so only the days it was done count. */
const dueThatDay = (habit: Habit, log: HabitLog, day: DateKey) =>
    isDue(habit, day, log) &&
    (!isFlexible(asOf(habit, day).schedule) || doneOn(habit, log, day));

export type DayStat = { date: DateKey; done: number; scheduled: number };

export function dayHistory(
    habits: Habit[],
    log: Log,
    { today, days }: RateWindow,
): DayStat[] {
    return range(shift(today, -(days - 1)), today).map((date) => {
        const due = habits.filter((h) => dueThatDay(h, log[h.id] ?? {}, date));
        return {
            date,
            scheduled: due.length,
            done: due.filter((h) => doneOn(h, log[h.id] ?? {}, date)).length,
        };
    });
}

/** Missed 2 of the last 3 scheduled days (before today) and not done today: time to troubleshoot. */
export function needsCheck(
    habit: Habit,
    log: HabitLog,
    today: DateKey,
): boolean {
    if (
        isFlexible(habit.schedule) ||
        log[today]?.skipped ||
        countsOn(habit, log, { day: today, today })
    ) {
        return false;
    }
    const past = range(habit.startDate, shift(today, -1))
        .filter((d) => isDue(habit, d, log))
        .slice(-3);
    if (past.length < 3) {
        return false;
    }
    return past.filter((d) => !doneOn(habit, log, d)).length >= 2;
}

/** How many of these habits are due on a day, and how many of those are done. Archived habits don't count. */
export function dayProgress(habits: Habit[], log: Log, day: DateKey) {
    const due = habits.filter(
        (h) => !h.archived && isDue(h, day, log[h.id] ?? {}),
    );
    return {
        due: due.length,
        done: due.filter((h) => doneOn(h, log[h.id] ?? {}, day)).length,
    };
}

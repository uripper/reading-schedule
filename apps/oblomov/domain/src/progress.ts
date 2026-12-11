import { levelKind } from "./levels.ts";
import type { DateKey, DayAsOf, Entry, Habit, HabitLog } from "./types.ts";
import { asOf } from "./versions.ts";

/** Highest ticked level. A plain check habit marks the day with value 1 (older entries have no level). */
function tickedLevel(habit: Habit, entry: Entry | undefined): number {
    if (habit.kind === "check") {
        return (entry?.value ?? 0) >= 1 ? (entry?.level ?? 0) : -1;
    }
    return entry?.level ?? -1;
}

/** Index of the highest level reached, or -1 if not done. Reaching a level counts every level before it. */
export function levelReached(habit: Habit, entry: Entry | undefined): number {
    const value = entry?.value ?? 0;
    const ticked = tickedLevel(habit, entry);
    const met = (i: number) => {
        const target = habit.levels[i]?.target ?? 0;
        switch (levelKind(habit, i)) {
            case "check":
                return ticked >= i;
            case "limit":
                return value <= target;
            case "count":
            case "timer":
                return value >= target;
        }
    };
    // A measured level only counts once every measured level below it is met, so the tiny version stays the floor.
    const measuredBelowMet = (i: number) =>
        habit.levels
            .slice(0, i)
            .every((_, j) => levelKind(habit, j) === "check" || met(j));
    return habit.levels.reduce(
        (best, _, i) => (met(i) && measuredBelowMet(i) ? i : best),
        -1,
    );
}

export const isDone = (habit: Habit, entry: Entry | undefined) =>
    levelReached(habit, entry) >= 0;

/** Done for streaks and rates. A limit can't be kept until the day is over, so today never counts for it. */
export const countsAsDone = (
    habit: Habit,
    entry: Entry | undefined,
    isToday: boolean,
) => !(isToday && habit.kind === "limit") && isDone(habit, entry);

/** The target to show next to the current value (next unreached measured level). */
export function nextTarget(habit: Habit, entry: Entry | undefined): number {
    if (habit.kind === "limit") {
        return habit.levels[0]?.target ?? 1;
    }
    const reached = levelReached(habit, entry);
    const measuredAt = habit.levels.flatMap((l, i) =>
        levelKind(habit, i) === "check" ? [] : [{ target: l.target, i }],
    );
    const next = measuredAt.find((m) => m.i > reached) ?? measuredAt.at(-1);
    return next?.target ?? 1;
}

/** The level to aim for next: the one after the highest reached, or -1 once the top is reached. Limits have none. */
export function nextLevel(habit: Habit, entry: Entry | undefined): number {
    if (habit.kind === "limit") {
        return -1;
    }
    const next = levelReached(habit, entry) + 1;
    return next < habit.levels.length ? next : -1;
}

/**
 * The levels to put in front of someone on a day (Tiny Habits): only the tiny version until it's done, then
 * the level reached and the one after it. Bigger stretches stay out of sight until they're the next step.
 */
export function shownLevels(habit: Habit, entry: Entry | undefined): number[] {
    const reached = levelReached(habit, entry);
    if (reached < 0) {
        return [0];
    }
    const next = nextLevel(habit, entry);
    return next < 0 ? [reached] : [reached, next];
}

/** Per-day versions: use the habit's settings as they were on that day. */
export const levelOn = (habit: Habit, log: HabitLog, day: DateKey) =>
    levelReached(asOf(habit, day), log[day]);
export const doneOn = (habit: Habit, log: HabitLog, day: DateKey) =>
    levelOn(habit, log, day) >= 0;
export const countsOn = (
    habit: Habit,
    log: HabitLog,
    { day, today }: DayAsOf,
) => countsAsDone(asOf(habit, day), log[day], day === today);

/** Done and out of the way for the day. A limit is "done" all day until you go over, so it's never finished. */
export const isFinished = (habit: Habit, log: HabitLog, day: DateKey) =>
    habit.kind !== "limit" && doneOn(habit, log, day);

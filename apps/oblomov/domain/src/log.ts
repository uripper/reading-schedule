/** Changes to the log: one entry per habit per day. */
import { toKey } from "./dates.ts";
import { plusMinutes, sessionMinutes } from "./timer.ts";
import type { DateKey, DoneSteps, Entry, HabitDay, Log } from "./types.ts";

/** A timer run, from start to stop, in epoch milliseconds. */
export interface TimerRun {
    readonly startedAt: number;
    readonly stoppedAt: number;
}

const valueOn = (log: Log, { habitId, day }: HabitDay) =>
    log[habitId]?.[day]?.value ?? 0;

function put(log: Log, { habitId, day }: HabitDay, entry: Entry | null): Log {
    const days = { ...log[habitId] };
    if (entry) {
        days[day] = entry;
    } else {
        delete days[day];
    }
    return { ...log, [habitId]: days };
}

/** Ticks a check habit's level for the day; null clears the day. */
export const setCheck = (log: Log, at: HabitDay, level: number | null): Log =>
    put(log, at, level === null ? null : { value: 1, level });

/** Ticks a mixed habit's level, where `value` is the measured amount and stays; null clears only the tick. */
export function tickLevel(log: Log, at: HabitDay, level: number | null): Log {
    const value = valueOn(log, at);
    if (level !== null) {
        return put(log, at, { value, level });
    }
    return put(log, at, value > 0 ? { value } : null);
}

/** A new amount for the day, keeping a ticked level (mixed habits). */
function amount(log: Log, at: HabitDay, value: number): Log {
    const level = log[at.habitId]?.[at.day]?.level;
    return put(log, at, {
        value: Math.max(0, value),
        ...(level !== undefined && { level }),
    });
}

export const addValue = (log: Log, at: HabitDay, delta: number): Log =>
    amount(log, at, valueOn(log, at) + delta);

export const setValue = (log: Log, at: HabitDay, value: number): Log =>
    amount(log, at, value);

export const setSkip = (log: Log, at: HabitDay, skip: boolean): Log =>
    put(log, at, skip ? { value: 0, skipped: true } : null);

export function toggleStep(
    steps: DoneSteps,
    day: DateKey,
    stepId: string,
): DoneSteps {
    const done = steps[day] ?? [];
    return {
        ...steps,
        [day]: done.includes(stepId)
            ? done.filter((s) => s !== stepId)
            : [...done, stepId],
    };
}

/** Logs a timer session to the second. A mis-tap (under 5 s) logs nothing. */
export function stopTimer(log: Log, at: HabitDay, run: TimerRun): Log {
    const minutes = sessionMinutes(run.startedAt, run.stoppedAt);
    if (!minutes) {
        return log;
    }
    return amount(log, at, plusMinutes(valueOn(log, at), minutes));
}

/** A stopped timer counts for the day it was started (meditating across midnight counts for the evening). */
export const timerDay = (day: DateKey, startedAt: number): DateKey => {
    const started = toKey(new Date(startedAt));
    return started < day ? started : day;
};

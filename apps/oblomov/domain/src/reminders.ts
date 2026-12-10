import { range, shift, toKey } from "./dates.ts";
import { doneOn } from "./progress.ts";
import { isDue, isSparse } from "./schedule.ts";
import type { DateKey, Habit, HabitLog, Log } from "./types.ts";

/** Far-apart days are looked up further ahead, so the next one is always scheduled. (A monthly goal on any day is due daily.) */
function horizonFor({ schedule: s }: Habit, horizon: number) {
    if (!isSparse(s) || s.type === "monthly") {
        return horizon;
    }
    return Math.max(horizon, s.type === "interval" ? s.every * 2 : 62);
}

/** When reminders are worked out from, and how many days ahead (7 by default). */
export interface ReminderWindow {
    readonly now: Date;
    readonly horizon?: number;
}

/** Days in the next `horizon` (from today) that should get a reminder: due, not done, and the time not passed. */
export function reminderDays(
    habit: Habit,
    log: HabitLog,
    { now, horizon = 7 }: ReminderWindow,
): DateKey[] {
    const time = habit.reminder;
    if (!time || habit.archived) {
        return [];
    }
    const today = toKey(now);
    const clock = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
    return range(today, shift(today, horizonFor(habit, horizon) - 1)).filter(
        (d) =>
            (d !== today || time > clock) &&
            isDue(habit, d, log) &&
            (habit.kind === "limit" || !doneOn(habit, log, d)),
    );
}

export type ReminderSlot = { day: DateKey; time: string; habitIds: string[] };

/**
 * One reminder per day and time, listing every habit due then, soonest first. Grouping keeps the count low
 * (Android allows about 500 scheduled alarms per app); `cap` keeps it under that, dropping the furthest days.
 * Four weeks ahead means reminders keep coming even if the app isn't opened for a while.
 */
export function reminderSlots(
    habits: Habit[],
    log: Log,
    {
        now,
        horizon = 28,
        cap = 400,
    }: ReminderWindow & { readonly cap?: number },
): ReminderSlot[] {
    const slots = new Map<string, ReminderSlot>();
    for (const h of habits) {
        const time = h.reminder ?? "";
        for (const day of reminderDays(h, log[h.id] ?? {}, { now, horizon })) {
            const key = `${day} ${time}`;
            const slot = slots.get(key) ?? { day, time, habitIds: [] };
            slot.habitIds.push(h.id);
            slots.set(key, slot);
        }
    }
    return [...slots.entries()]
        .sort(([a], [b]) => (a < b ? -1 : 1))
        .slice(0, cap)
        .map(([, s]) => s);
}

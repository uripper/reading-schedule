import type { DateKey, Habit, Settings } from "./types.ts";

const settingsOf = ({ kind, levels, schedule }: Habit): Settings => ({
    kind,
    levels,
    schedule,
});
const same = (a: Settings, b: Settings) =>
    JSON.stringify(a) === JSON.stringify(b);

/** The habit as it was set up on `day`. Edits apply from the day they were made; earlier days keep the old settings. */
export function asOf(habit: Habit, day: DateKey): Habit {
    const old = habit.past?.find((p) => day < p.until);
    return old
        ? {
              ...habit,
              kind: old.kind,
              levels: old.levels,
              schedule: old.schedule,
          }
        : habit;
}

/** Save an edit, keeping the previous settings for days before `today`. */
export function applyEdit(old: Habit, next: Habit, today: DateKey): Habit {
    if (same(settingsOf(old), settingsOf(next))) {
        return { ...next, past: old.past };
    }
    const currentSince = old.past?.at(-1)?.until ?? old.startDate;
    if (currentSince >= today) {
        return { ...next, past: old.past };
    }
    return {
        ...next,
        past: [...(old.past ?? []), { ...settingsOf(old), until: today }],
    };
}

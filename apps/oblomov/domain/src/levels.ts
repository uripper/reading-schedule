import type { Habit, HabitKind, Level } from "./types.ts";

/**
 * How one level is logged. A count or timer habit can have levels that are ticked off instead of measured
 * (`Level.check`), e.g. "Look at a math problem" → "Solve 5". Limits never mix.
 */
export const levelKind = (habit: Habit, i: number): HabitKind =>
    habit.kind !== "limit" && habit.levels[i]?.check ? "check" : habit.kind;

/** Some levels are ticked and some are measured. */
export const isMixed = (habit: Habit) =>
    habit.kind !== "check" &&
    habit.kind !== "limit" &&
    habit.levels.some((l) => l.check);

/** A level without its tick flag. */
function untick(l: Level): Level {
    const copy = { ...l };
    delete copy.check;
    return copy;
}

const measured = (l: Level): Level => ({
    ...untick(l),
    target: Math.max(1, l.target),
});
const ticked = (l: Level): Level => ({ ...l, check: true });

/** Change the whole habit's type: every level becomes that type. */
export function setKind(habit: Habit, kind: HabitKind): Habit {
    const levels = habit.levels.map((l) => ({
        ...untick(l),
        target: kind === "check" ? 1 : l.target || 1,
    }));
    return { ...habit, kind, levels };
}

/** A counted or timed habit whose levels are all ticked is a plain check habit. */
export const settleKind = (habit: Habit): Habit =>
    habit.kind !== "check" &&
    habit.kind !== "limit" &&
    habit.levels.every((l) => l.check)
        ? setKind(habit, "check")
        : habit;

/** Drop a stretch. */
export const removeLevel = (habit: Habit, i: number): Habit =>
    settleKind({ ...habit, levels: habit.levels.filter((_, j) => j !== i) });

/** Change one level's type. All measured levels share the habit's measure (count or timer). */
export function setLevelKind(habit: Habit, i: number, kind: HabitKind): Habit {
    if (kind === "check") {
        return settleKind({
            ...habit,
            levels: habit.levels.map((l, j) => (j === i ? ticked(l) : l)),
        });
    }
    const wasCheck = (j: number) => levelKind(habit, j) === "check";
    const levels = habit.levels.map((l, j) =>
        j === i || !wasCheck(j) ? measured(l) : ticked(l),
    );
    return { ...habit, kind, levels };
}

/** Level to log after tapping stretch `i` when `reached` is the highest done: tapping the highest steps back one. */
export const tapLevel = (reached: number, i: number) =>
    i === reached ? Math.max(0, i - 1) : i;

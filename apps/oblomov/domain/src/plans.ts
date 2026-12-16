import type { Aspiration, Habit } from "./types.ts";

/** The plan (goal) a habit was made from or filed under. */
export const planOf = (habitId: string, aspirations: Aspiration[]) =>
    aspirations.find((a) => a.behaviors.some((b) => b.habitId === habitId));

export type PlanGroup = { plan: Aspiration | null; habits: Habit[] };

/** Habits grouped under their plans, in plan order. Habits with no plan come last. Empty groups are left out. */
export function byPlan(
    habits: Habit[],
    aspirations: Aspiration[],
): PlanGroup[] {
    const groups = new Map<Aspiration | null, PlanGroup>(
        aspirations.map((plan) => [plan, { plan, habits: [] }]),
    );
    groups.set(null, { plan: null, habits: [] });
    for (const h of habits) {
        groups.get(planOf(h.id, aspirations) ?? null)?.habits.push(h);
    }
    return [...groups.values()].filter((g) => g.habits.length);
}

/** Clears every behavior's link to a habit. The behaviors stay, since they're the user's own brainstorm. */
export const unlinkHabit = (
    aspirations: Aspiration[],
    habitId: string,
): Aspiration[] =>
    aspirations.map((a) =>
        a.behaviors.some((b) => b.habitId === habitId)
            ? {
                  ...a,
                  behaviors: a.behaviors.map((b) =>
                      b.habitId === habitId ? { ...b, habitId: undefined } : b,
                  ),
              }
            : a,
    );

/** The plan to file a habit under (null for none), and the id for a new link's behavior. */
export interface PlanFiling {
    readonly planId: string | null;
    readonly newBehaviorId: string;
}

/**
 * File a habit under one plan (or none). Links to other plans are cleared but their behaviors are kept,
 * since they're the user's own brainstorm. A new link is added as an unrated behavior named after the habit.
 */
export function setPlan(
    aspirations: Aspiration[],
    habit: Habit,
    { planId, newBehaviorId }: PlanFiling,
): Aspiration[] {
    if (planOf(habit.id, aspirations)?.id === planId) {
        return aspirations;
    }
    return unlinkHabit(aspirations, habit.id).map((a) =>
        a.id === planId
            ? {
                  ...a,
                  behaviors: [
                      ...a.behaviors,
                      {
                          id: newBehaviorId,
                          text: habit.name,
                          impact: null,
                          ease: null,
                          habitId: habit.id,
                      },
                  ],
              }
            : a,
    );
}

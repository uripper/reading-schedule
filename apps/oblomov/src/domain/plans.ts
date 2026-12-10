import type { Aspiration, Habit } from "./types"

/** The plan (goal) a habit was made from or filed under. */
export const planOf = (habitId: string, aspirations: Aspiration[]) =>
  aspirations.find((a) => a.behaviors.some((b) => b.habitId === habitId))

export type PlanGroup = { plan: Aspiration | null; habits: Habit[] }

/** Habits grouped under their plans, in plan order. Habits with no plan come last. Empty groups are left out. */
export function byPlan(habits: Habit[], aspirations: Aspiration[]): PlanGroup[] {
  const groups: PlanGroup[] = aspirations.map((plan) => ({ plan, habits: [] }))
  const none: PlanGroup = { plan: null, habits: [] }
  for (const h of habits) {
    const plan = planOf(h.id, aspirations)
    ;(plan ? groups.find((g) => g.plan === plan)! : none).habits.push(h)
  }
  return [...groups, none].filter((g) => g.habits.length)
}

/**
 * File a habit under one plan (or none). Links to other plans are cleared but their behaviors are kept,
 * since they're the user's own brainstorm. A new link is added as an unrated behavior named after the habit.
 */
export function setPlan(aspirations: Aspiration[], habit: Habit, planId: string | null, newId: string): Aspiration[] {
  return aspirations.map((a) => {
    const linked = a.behaviors.some((b) => b.habitId === habit.id)
    if (a.id === planId)
      return linked
        ? a
        : { ...a, behaviors: [...a.behaviors, { id: newId, text: habit.name, impact: null, ease: null, habitId: habit.id }] }
    if (!linked) return a
    return { ...a, behaviors: a.behaviors.map((b) => (b.habitId === habit.id ? { ...b, habitId: undefined } : b)) }
  })
}

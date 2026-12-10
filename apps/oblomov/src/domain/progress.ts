import type { DateKey, Entry, Habit, HabitLog } from "./types"
import { levelKind } from "./levels"
import { asOf } from "./versions"

/** Highest ticked level. A plain check habit marks the day with value 1 (older entries have no level). */
function tickedLevel(habit: Habit, entry: Entry | undefined): number {
  if (habit.kind === "check") return (entry?.value ?? 0) >= 1 ? (entry?.level ?? 0) : -1
  return entry?.level ?? -1
}

/** Index of the highest level reached, or -1 if not done. Reaching a level counts every level before it. */
export function levelReached(habit: Habit, entry: Entry | undefined): number {
  const value = entry?.value ?? 0
  const ticked = tickedLevel(habit, entry)
  const met = (i: number) => {
    switch (levelKind(habit, i)) {
      case "check":
        return ticked >= i
      case "limit":
        return value <= habit.levels[i].target
      default:
        return value >= habit.levels[i].target
    }
  }
  return habit.levels.reduce((best, _, i) => (met(i) ? i : best), -1)
}

export const isDone = (habit: Habit, entry: Entry | undefined) => levelReached(habit, entry) >= 0

/** Done for streaks and rates. A limit can't be kept until the day is over, so today never counts for it. */
export const countsAsDone = (habit: Habit, entry: Entry | undefined, isToday: boolean) =>
  !(isToday && habit.kind === "limit") && isDone(habit, entry)

/** The target to show next to the current value (next unreached measured level). */
export function nextTarget(habit: Habit, entry: Entry | undefined): number {
  if (habit.kind === "limit") return habit.levels[0].target
  const reached = levelReached(habit, entry)
  const measuredAt = habit.levels.flatMap((l, i) => (levelKind(habit, i) === "check" ? [] : [{ target: l.target, i }]))
  const next = measuredAt.find((m) => m.i > reached) ?? measuredAt.at(-1)
  return next?.target ?? 1
}

/** Per-day versions: use the habit's settings as they were on that day. */
export const levelOn = (habit: Habit, log: HabitLog, day: DateKey) => levelReached(asOf(habit, day), log[day])
export const doneOn = (habit: Habit, log: HabitLog, day: DateKey) => levelOn(habit, log, day) >= 0
export const countsOn = (habit: Habit, log: HabitLog, day: DateKey, today: DateKey) =>
  countsAsDone(asOf(habit, day), log[day], day === today)

/** Done and out of the way for the day. A limit is "done" all day until you go over, so it's never finished. */
export const isFinished = (habit: Habit, log: HabitLog, day: DateKey) =>
  habit.kind !== "limit" && doneOn(habit, log, day)

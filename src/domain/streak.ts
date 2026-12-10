import { monthStart, range } from "./dates"
import { countsOn, doneOn } from "./progress"
import { isDue, isFlexible, isMonthly, periodStart } from "./schedule"
import type { DateKey, Habit, HabitLog } from "./types"

export type Streaks = { current: number; best: number; unit: "day" | "week" | "month" }

/**
 * Walks periods oldest → newest. The last period (today / this week) only
 * extends a streak; it never breaks it, because it is still in progress.
 */
function walk(results: boolean[]): { current: number; best: number } {
  let run = 0
  let best = 0
  results.forEach((ok, i) => {
    const inProgress = i === results.length - 1
    if (ok) run++
    else if (!inProgress) run = 0
    best = Math.max(best, run)
  })
  return { current: run, best }
}

export function streaks(habit: Habit, log: HabitLog, today: DateKey): Streaks {
  const { schedule } = habit
  const days = range(habit.startDate, today)
  const done = (d: DateKey) => doneOn(habit, log, d)

  if (isFlexible(schedule)) {
    const periods = new Map<DateKey, number>()
    days.forEach((d) => {
      const p = periodStart(schedule, d)
      periods.set(p, (periods.get(p) ?? 0) + (done(d) ? 1 : 0))
    })
    return { ...walk([...periods.values()].map((n) => n >= schedule.times)), unit: schedule.type === "weekly" ? "week" : "month" }
  }

  const scheduled = days.filter((d) => isDue(habit, d, log))

  if (isMonthly(schedule)) {
    // A month counts when every one of its days was done. This month is in progress.
    const months = new Map<DateKey, boolean>()
    scheduled.forEach((d) => {
      const m = monthStart(d)
      months.set(m, (months.get(m) ?? true) && countsOn(habit, log, d, today))
    })
    if (!months.has(monthStart(today))) months.set(monthStart(today), false)
    return { ...walk([...months.values()]), unit: "month" }
  }

  const results = scheduled.map((d) => countsOn(habit, log, d, today))
  // If today isn't scheduled, the last result is a real past day and may break the run.
  if (scheduled.at(-1) !== today) results.push(false)
  const r = walk(results)
  return { current: r.current, best: r.best, unit: "day" }
}

/** Progress on a weekly or monthly goal so far, or null for other repeats. */
export function periodProgress(habit: Habit, log: HabitLog, today: DateKey) {
  const s = habit.schedule
  if (!isFlexible(s)) return null
  const done = range(periodStart(s, today), today).filter((d) => doneOn(habit, log, d)).length
  return { done, times: s.times, unit: s.type === "weekly" ? ("week" as const) : ("month" as const) }
}

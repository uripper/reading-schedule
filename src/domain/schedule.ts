import { daysBetween, daysInMonth, monthDay, monthStart, range, shift, weekday, weekStart } from "./dates"
import { doneOn } from "./progress"
import type { DateKey, Habit, HabitLog, Schedule, ScheduleOf } from "./types"
import { asOf } from "./versions"

const mod = (a: number, n: number) => ((a % n) + n) % n

export const isMonthly = (s: Schedule): s is ScheduleOf<"dates" | "nth" | "monthly"> =>
  s.type === "dates" || s.type === "nth" || s.type === "monthly"

/** A number of times a week or month, on any days. */
export const isFlexible = (s: Schedule): s is ScheduleOf<"weekly" | "monthly"> => s.type === "weekly" || s.type === "monthly"

/** First day of the week or month a flexible goal is counted over. */
export const periodStart = (s: ScheduleOf<"weekly" | "monthly">, day: DateKey) =>
  s.type === "weekly" ? weekStart(day) : monthStart(day)

/** So far apart that a month can hold one day or none. */
export const isSparse = (s: Schedule) => isMonthly(s) || (s.type === "interval" && s.every > 7)

/** Has enough chosen to ever show. */
export const isComplete = (s: Schedule) => !("days" in s) || s.days.length > 0

export function isScheduled(habit: Habit, day: DateKey): boolean {
  if (day < habit.startDate) return false
  const s = asOf(habit, day).schedule
  switch (s.type) {
    case "daily":
    case "weekly":
    case "monthly":
      return true
    case "weekdays":
      return s.days.includes(weekday(day))
    case "interval":
      return mod(daysBetween(s.from ?? habit.startDate, day), Math.max(s.every, 1)) === 0
    case "dates": {
      const last = daysInMonth(day)
      return s.days.some((d) => Math.min(d, last) === monthDay(day))
    }
    case "nth":
      return (
        weekday(day) === s.day &&
        (s.week < 0 ? monthDay(day) + 7 > daysInMonth(day) : Math.ceil(monthDay(day) / 7) === s.week)
      )
  }
}

/** This week's or month's goal was met before `day`. */
function metBefore(habit: Habit, day: DateKey, log: HabitLog): boolean {
  const s = asOf(habit, day).schedule
  if (!isFlexible(s) || doneOn(habit, log, day)) return false
  const before = range(periodStart(s, day), day).slice(0, -1)
  return before.filter((d) => doneOn(habit, log, d)).length >= s.times
}

/**
 * Scheduled and not skipped. A weekly or monthly goal stops being due for the rest of the week or month once
 * it's met (a day it was done on still counts).
 */
export const isDue = (habit: Habit, day: DateKey, log: HabitLog): boolean =>
  isScheduled(habit, day) && !log[day]?.skipped && !metBefore(habit, day, log)

/** On Today. Skipped days and met weekly goals stay listed; a met monthly goal is gone until next month. */
export const isShown = (habit: Habit, day: DateKey, log: HabitLog): boolean =>
  isScheduled(habit, day) && !(asOf(habit, day).schedule.type === "monthly" && metBefore(habit, day, log))

/** The first day from `from` on that the habit is due, if any within about a year. */
export function nextDue(habit: Habit, from: DateKey, log: HabitLog): DateKey | null {
  for (let i = 0; i <= 366; i++) {
    const day = shift(from, i)
    if (isDue(habit, day, log)) return day
  }
  return null
}

/** Logging a day before the start moves the start back. Every-N-days schedules keep their days. */
export function extendStart(habit: Habit, day: DateKey): Habit {
  const gap = daysBetween(day, habit.startDate)
  if (gap <= 0) return habit
  const every = habit.schedule.type === "interval" && !habit.schedule.from ? Math.max(habit.schedule.every, 1) : 1
  return { ...habit, startDate: shift(habit.startDate, -Math.ceil(gap / every) * every) }
}

import { format } from "date-fns"
import { fromKey } from "@/domain/dates"
import { levelKind } from "@/domain/levels"
import { formatDuration } from "@/domain/timer"
import type { DateKey, Habit, HabitKind, Schedule } from "@/domain/types"

export const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"]
/** Monday first. */
export const WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0]
export const DAY_SHORT = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"]

export const kindLabels: Record<HabitKind, string> = {
  check: "Check",
  count: "Count",
  timer: "Timer",
  limit: "Limit",
}

export const levelName = (i: number) => (i === 0 ? "Tiny" : `Stretch ${i}`)

export function levelText(habit: Habit, i: number) {
  const level = habit.levels[i]
  if (levelKind(habit, i) === "check") return level.label
  if (habit.kind === "timer") return Number.isInteger(level.target) ? `${level.target} min` : formatDuration(level.target)
  const unit = habit.unit
  const n = `${level.target}${unit ? ` ${unit}` : ""}`
  return habit.kind === "limit" ? `Max ${n}` : n
}

/** Keyed by `week` of a monthly weekday. */
export const weekNames: Record<string, string> = { "1": "First", "2": "Second", "3": "Third", "4": "Fourth", "-1": "Last" }

export const dayText = (day: DateKey) => format(fromKey(day), "EEE d MMM")

const times = (n: number) => (n === 1 ? "Once" : `${n} times`)
const ordinal = (n: number) => format(new Date(2000, 0, n), "do")

function weekdaysText(days: number[]) {
  const ordered = WEEK_ORDER.filter((d) => days.includes(d))
  if (ordered.length === 7) return "Every day"
  if (ordered.join() === "1,2,3,4,5") return "Monday to Friday"
  return ordered.map((d) => DAYS[d].slice(0, 3)).join(", ")
}

export function scheduleText(s: Schedule) {
  switch (s.type) {
    case "daily":
      return "Every day"
    case "weekdays":
      return weekdaysText(s.days)
    case "interval":
      return s.every === 1 ? "Every day" : `Every ${s.every} days`
    case "weekly":
      return `${times(s.times)} a week`
    case "dates":
      return `Monthly on the ${s.days.map(ordinal).join(", ")}`
    case "nth":
      return `${weekNames[s.week]} ${DAYS[s.day]} of the month`
    case "monthly":
      return `${times(s.times)} a month`
  }
}

/** After a streak's number: "3w". */
export const streakShort = { day: "d", week: "w", month: "mo" }

export const pct = (n: number) => `${Math.round(n * 100)}%`

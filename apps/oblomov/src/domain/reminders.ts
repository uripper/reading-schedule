import { range, shift, toKey } from "./dates"
import { doneOn } from "./progress"
import { isDue, isSparse } from "./schedule"
import type { DateKey, Habit, HabitLog, Log } from "./types"

/** Far-apart days are looked up further ahead, so the next one is always scheduled. (A monthly goal on any day is due daily.) */
function horizonFor({ schedule: s }: Habit, horizon: number) {
  if (!isSparse(s) || s.type === "monthly") return horizon
  return Math.max(horizon, s.type === "interval" ? s.every * 2 : 62)
}

/** Days in the next `horizon` (from today) that should get a reminder: due, not done, and the time not passed. */
export function reminderDays(habit: Habit, log: HabitLog, now: Date, horizon = 7): DateKey[] {
  if (!habit.reminder || habit.archived) return []
  const today = toKey(now)
  const clock = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`
  return range(today, shift(today, horizonFor(habit, horizon) - 1)).filter(
    (d) =>
      (d !== today || habit.reminder! > clock) &&
      isDue(habit, d, log) &&
      (habit.kind === "limit" || !doneOn(habit, log, d)),
  )
}

export type ReminderSlot = { day: DateKey; time: string; habitIds: string[] }

/**
 * One reminder per day and time, listing every habit due then, soonest first. Grouping keeps the count low
 * (Android allows about 500 scheduled alarms per app); `cap` keeps it under that, dropping the furthest days.
 * Four weeks ahead means reminders keep coming even if the app isn't opened for a while.
 */
export function reminderSlots(habits: Habit[], log: Log, now: Date, horizon = 28, cap = 400): ReminderSlot[] {
  const slots = new Map<string, ReminderSlot>()
  for (const h of habits)
    for (const day of reminderDays(h, log[h.id] ?? {}, now, horizon)) {
      const key = `${day} ${h.reminder}`
      const slot = slots.get(key) ?? { day, time: h.reminder!, habitIds: [] }
      slot.habitIds.push(h.id)
      slots.set(key, slot)
    }
  return [...slots.entries()]
    .sort(([a], [b]) => (a < b ? -1 : 1))
    .slice(0, cap)
    .map(([, s]) => s)
}

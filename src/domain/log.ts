import { toKey } from "./dates"
import { plusMinutes, sessionMinutes } from "./timer"
import type { DateKey, DoneSteps, Entry, Log } from "./types"

function put(log: Log, habitId: string, day: DateKey, entry: Entry | null): Log {
  const { [day]: _old, ...rest } = log[habitId] ?? {}
  return { ...log, [habitId]: entry ? { ...rest, [day]: entry } : rest }
}

/** level = null clears the day. keepValue: a mixed habit, where `value` is the measured amount and stays. */
export function setCheck(log: Log, habitId: string, day: DateKey, level: number | null, keepValue = false): Log {
  if (!keepValue) return put(log, habitId, day, level === null ? null : { value: 1, level })
  const value = log[habitId]?.[day]?.value ?? 0
  if (level !== null) return put(log, habitId, day, { value, level })
  return put(log, habitId, day, value > 0 ? { value } : null)
}

/** A new amount for the day, keeping a ticked level (mixed habits). */
function amount(log: Log, habitId: string, day: DateKey, value: number): Log {
  const level = log[habitId]?.[day]?.level
  return put(log, habitId, day, { value: Math.max(0, value), ...(level !== undefined && { level }) })
}

export const addValue = (log: Log, habitId: string, day: DateKey, delta: number): Log =>
  amount(log, habitId, day, (log[habitId]?.[day]?.value ?? 0) + delta)

export const setSkip = (log: Log, habitId: string, day: DateKey, skip: boolean): Log =>
  put(log, habitId, day, skip ? { value: 0, skipped: true } : null)

export function toggleStep(steps: DoneSteps, day: DateKey, stepId: string): DoneSteps {
  const done = steps[day] ?? []
  return { ...steps, [day]: done.includes(stepId) ? done.filter((s) => s !== stepId) : [...done, stepId] }
}

/** Logs a timer session to the second. A mis-tap (under 5 s) logs nothing. */
export function stopTimer(log: Log, habitId: string, day: DateKey, startedAt: number, now: number): Log {
  const minutes = sessionMinutes(startedAt, now)
  return minutes ? amount(log, habitId, day, plusMinutes(log[habitId]?.[day]?.value ?? 0, minutes)) : log
}

export const setValue = (log: Log, habitId: string, day: DateKey, value: number): Log =>
  amount(log, habitId, day, value)

/** A stopped timer counts for the day it was started (meditating across midnight counts for the evening). */
export const timerDay = (day: DateKey, startedAt: number): DateKey => {
  const started = toKey(new Date(startedAt))
  return started < day ? started : day
}

import { levelKind } from "./levels"
import type { Entry, Habit } from "./types"

/** Shorter than this is a mis-tap (start then stop straight away): nothing is logged. */
export const MIN_SESSION_S = 5
/** Longer than this was probably left running: ask before logging. */
export const LONG_SESSION_MIN = 180

/** Minutes in a timer session, to the second. */
export function sessionMinutes(startedAt: number, now: number) {
  const secs = Math.round((now - startedAt) / 1000)
  return secs < MIN_SESSION_S ? 0 : secs / 60
}

/** Add minutes, keeping whole seconds (so 30 × 20 s is exactly 10 min). */
export const plusMinutes = (a: number, b: number) => Math.round((a + b) * 60) / 60

export const isLongSession = (startedAt: number, now: number) => now - startedAt > LONG_SESSION_MIN * 60_000

const pad = (n: number) => String(n).padStart(2, "0")

/** 0:20, 10:00, 1:05:05. */
export function formatDuration(minutes: number) {
  const total = Math.round(minutes * 60)
  const h = Math.floor(total / 3600)
  const m = Math.floor((total % 3600) / 60)
  const s = total % 60
  return h ? `${h}:${pad(m)}:${pad(s)}` : `${m}:${pad(s)}`
}

/** "10" or "2.5" minutes, "3:20", or "1:05:00". Null if it isn't a duration. */
export function parseDuration(text: string): number | null {
  const t = text.trim()
  if (/^\d+(\.\d+)?$/.test(t)) return Number(t)
  const parts = t.split(":")
  if (parts.length < 2 || parts.length > 3 || !parts.every((p) => /^\d+$/.test(p))) return null
  const [s, m, h = 0] = parts.map(Number).reverse()
  if (s > 59 || (parts.length === 3 && m > 59)) return null
  return h * 60 + m + s / 60
}

/** When a timer started at `startedAt` reaches the next measured target, or null if all are reached. */
export function targetAt(habit: Habit, entry: Entry | undefined, startedAt: number): number | null {
  const value = entry?.value ?? 0
  const next = habit.levels.find((l, i) => levelKind(habit, i) !== "check" && l.target > value)
  return next ? startedAt + (next.target - value) * 60_000 : null
}

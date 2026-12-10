import { useEffect, useState } from "react"
import { isDone, levelReached, nextTarget } from "@/domain/progress"
import type { DateKey, Habit } from "@/domain/types"
import { asOf } from "@/domain/versions"
import * as Haptics from "expo-haptics"
import { Platform } from "react-native"
import { today } from "@/domain/dates"
import { syncReminders } from "@/services/reminders"
import { syncTimerAlert } from "@/services/timer-alerts"
import { useStore } from "@/state/store"
import { celebrate } from "./celebrate"

/** Timer runs already celebrated (when they reached the target while running), so stopping doesn't celebrate again. */
const celebratedRuns = new Set<string>()

const tick = () => {
  if (Platform.OS !== "web") Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium)
}

/** Everything a card needs to show and change one habit on one day. */
export function useHabitDay(current: Habit, day: DateKey) {
  const habit = asOf(current, day)
  const entry = useStore((s) => s.log[habit.id]?.[day])
  const startedAt = useStore((s) => s.timers[habit.id])
  const store = useStore.getState
  const runKey = startedAt !== undefined ? `${habit.id}:${startedAt}` : ""

  /** Run a change, then celebrate if it took the habit from not done to done. */
  const withCelebration = (change: () => void) => {
    const before = isDone(habit, store().log[habit.id]?.[day])
    change()
    const after = isDone(habit, store().log[habit.id]?.[day])
    if (!before && after && !celebratedRuns.has(runKey)) celebrate(habit.celebration)
    if (store().habits.some((h) => h.reminder)) syncReminders()
    syncTimerAlert(habit.id, today())
  }

  return {
    entry,
    value: entry?.value ?? 0,
    level: levelReached(habit, entry),
    done: isDone(habit, entry),
    target: nextTarget(habit, entry),
    running: startedAt !== undefined,
    startedAt,
    check: (level: number | null) => withCelebration(() => store().check(habit.id, day, level)),
    add: (delta: number) => withCelebration(() => store().add(habit.id, day, delta)),
    setTotal: (n: number) => withCelebration(() => store().setValue(habit.id, day, n)),
    skip: (on: boolean) => withCelebration(() => store().skip(habit.id, day, on)),
    toggleTimer: () => {
      tick()
      withCelebration(() => store().toggleTimer(habit.id, day))
    },
    discardTimer: () => {
      tick()
      store().discardTimer(habit.id)
      syncTimerAlert(habit.id, today())
    },
    /** Call as a running timer's total changes: celebrates once, the moment the target is reached. */
    reachTarget: (total: number) => {
      if (!runKey || celebratedRuns.has(runKey) || isDone(habit, entry)) return
      if (!isDone(habit, { ...entry, value: total })) return
      celebratedRuns.add(runKey)
      celebrate(habit.celebration)
    },
  }
}

/** Current time in ms, refreshed every `ms` while active (for running timers). */
export function useNow(active: boolean, ms = 1000) {
  const [now, setNow] = useState(0)
  useEffect(() => {
    if (!active) return
    const tick = () => setNow(Date.now())
    tick()
    const t = setInterval(tick, ms)
    return () => clearInterval(t)
  }, [active, ms])
  return now
}

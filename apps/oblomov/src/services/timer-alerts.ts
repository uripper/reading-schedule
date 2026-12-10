import * as Notifications from "expo-notifications"
import { Platform } from "react-native"
import { timerDay } from "@/domain/log"
import { formatDuration, targetAt } from "@/domain/timer"
import type { DateKey } from "@/domain/types"
import { asOf } from "@/domain/versions"
import { useStore } from "@/state/store"

/** Identifiers of timer alerts. Reminder syncing leaves these alone. */
export const TIMER_ALERT = "timer|"

/**
 * While a habit's timer runs, keeps one notification scheduled for when it reaches the next target, so a locked
 * phone still says "Reached 10 min". Cancelled when the timer stops. Run after any change to the habit.
 */
export async function syncTimerAlert(habitId: string, today: DateKey) {
  if (Platform.OS === "web") return
  const identifier = `${TIMER_ALERT}${habitId}`
  await Notifications.cancelScheduledNotificationAsync(identifier).catch(() => {})
  const { habits, log, timers } = useStore.getState()
  const startedAt = timers[habitId]
  const habit = habits.find((h) => h.id === habitId)
  if (startedAt === undefined || !habit) return
  const day = timerDay(today, startedAt)
  const entry = log[habitId]?.[day]
  const at = targetAt(asOf(habit, day), entry, startedAt)
  if (at === null || at <= Date.now()) return
  const { granted } = await Notifications.requestPermissionsAsync()
  if (!granted) return
  const reached = (entry?.value ?? 0) + (at - startedAt) / 60_000
  const label = Number.isInteger(Math.round(reached * 60) / 60) ? `${Math.round(reached)} min` : formatDuration(reached)
  await Notifications.scheduleNotificationAsync({
    identifier,
    content: { title: habit.name, body: `Reached ${label}` },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: new Date(at) },
  })
}

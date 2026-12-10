import * as Notifications from "expo-notifications"
import { Platform } from "react-native"
import { afterI } from "@/domain/chain"
import { fromKey } from "@/domain/dates"
import { reminderSlots, type ReminderSlot } from "@/domain/reminders"
import type { Habit, Log } from "@/domain/types"
import { useStore } from "@/state/store"

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: false,
    shouldSetBadge: false,
  }),
})

function contentOf(slot: ReminderSlot, habits: Habit[]) {
  const due = slot.habitIds.map((id) => habits.find((h) => h.id === id)!)
  if (due.length === 1) return { title: due[0].name, body: afterI(due[0].anchor) || undefined }
  return { title: `${due.length} habits`, body: due.map((h) => h.name).join(", ") }
}

/** Short stable hash, so a renamed habit gets a fresh notification. */
const hash = (s: string) => [...s].reduce((h, c) => (h * 33 + c.charCodeAt(0)) >>> 0, 5381).toString(36)

/**
 * Makes the scheduled notifications match the next four weeks of reminders: one per day and time, naming every
 * habit due then and not yet done. Only the differences are cancelled or scheduled, so it's cheap to run after
 * every change. Runs one at a time.
 */
let queue = Promise.resolve()
export function syncAllReminders(habits: Habit[], log: Log) {
  if (Platform.OS === "web") return Promise.resolve()
  queue = queue.then(() => apply(habits, log)).catch(() => {})
  return queue
}

async function apply(habits: Habit[], log: Log) {
  const slots = reminderSlots(habits, log, new Date())
  const wanted = new Map<string, { slot: ReminderSlot; content: ReturnType<typeof contentOf> }>(
    slots.map((slot) => {
      const content = contentOf(slot, habits)
      return [`rem|${slot.day}|${slot.time}|${hash(JSON.stringify(content))}`, { slot, content }]
    }),
  )
  // Timer alerts are managed by timer-alerts.ts.
  const existing = (await Notifications.getAllScheduledNotificationsAsync()).filter((n) => !n.identifier.startsWith("timer|"))
  const have = new Set(existing.map((n) => n.identifier))
  await Promise.all(
    existing.filter((n) => !wanted.has(n.identifier)).map((n) => Notifications.cancelScheduledNotificationAsync(n.identifier)),
  )
  const add = [...wanted].filter(([id]) => !have.has(id))
  if (!add.length) return
  const { granted } = await Notifications.requestPermissionsAsync()
  if (!granted) return
  await Promise.all(
    add.map(([identifier, { slot, content }]) => {
      const [hour, minute] = slot.time.split(":").map(Number)
      const date = fromKey(slot.day)
      date.setHours(hour, minute)
      return Notifications.scheduleNotificationAsync({
        identifier,
        content,
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date },
      })
    }),
  )
}

/** Re-sync from the saved data. Call after anything that changes habits or the log. */
export const syncReminders = () => {
  const { habits, log } = useStore.getState()
  return syncAllReminders(habits, log)
}

/** After a restore. Kept for callers; syncing already removes anything that's no longer wanted. */
export const resetReminders = syncAllReminders

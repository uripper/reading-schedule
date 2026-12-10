import { useEffect } from "react"
import { AppState } from "react-native"
import { syncAllReminders } from "@/services/reminders"
import { useStore } from "@/state/store"

/** Keeps the next week of reminders scheduled: once saved data has loaded, and whenever the app comes back. */
export function useReminderSync() {
  useEffect(() => {
    const sync = () => {
      const { habits, log } = useStore.getState()
      syncAllReminders(habits, log)
    }
    const unsub = useStore.persist.hasHydrated() ? (sync(), () => {}) : useStore.persist.onFinishHydration(sync)
    const sub = AppState.addEventListener("change", (s) => s === "active" && sync())
    return () => {
      unsub()
      sub.remove()
    }
  }, [])
}

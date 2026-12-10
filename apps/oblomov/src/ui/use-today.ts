import { useEffect, useState } from "react"
import { AppState } from "react-native"
import { today } from "@/domain/dates"

/** Current day key; refreshes when the app comes back to the foreground, and each minute (past midnight). */
export function useToday() {
  const [day, setDay] = useState(today)
  useEffect(() => {
    const sub = AppState.addEventListener("change", (s) => s === "active" && setDay(today()))
    const tick = setInterval(() => setDay(today()), 60_000)
    return () => {
      sub.remove()
      clearInterval(tick)
    }
  }, [])
  return day
}

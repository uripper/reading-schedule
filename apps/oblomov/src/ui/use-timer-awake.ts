import { activateKeepAwakeAsync, deactivateKeepAwake } from "expo-keep-awake"
import { useEffect } from "react"
import { useStore } from "@/state/store"

const TAG = "timer"

/** Keeps the screen on while any timer runs, so it can be watched. */
export function useTimerAwake() {
  const running = useStore((s) => Object.keys(s.timers).length > 0)
  useEffect(() => {
    if (!running) return
    activateKeepAwakeAsync(TAG).catch(() => {})
    return () => {
      deactivateKeepAwake(TAG).catch(() => {})
    }
  }, [running])
}

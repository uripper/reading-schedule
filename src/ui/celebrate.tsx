import * as Haptics from "expo-haptics"
import { toast } from "neobrutalism-native"
import { Dimensions, Platform } from "react-native"
import ConfettiCannon from "react-native-confetti-cannon"
import { create } from "zustand"
import { habitColors } from "./theme"

const useBurst = create<{ key: number }>(() => ({ key: 0 }))

/** Tiny Habits: celebrate right after the behavior. */
export function celebrate(text: string) {
  if (Platform.OS !== "web") Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)
  useBurst.setState((s) => ({ key: s.key + 1 }))
  if (text) toast.success(text, { duration: 2500 })
}

export function Confetti() {
  const key = useBurst((s) => s.key)
  if (!key) return null
  return (
    <ConfettiCannon
      key={key}
      count={60}
      origin={{ x: Dimensions.get("window").width / 2, y: -20 }}
      fadeOut
      fallSpeed={2200}
      colors={habitColors}
    />
  )
}

import { Input } from "neobrutalism-native"
import { useState } from "react"
import { formatDuration, parseDuration } from "@/domain/timer"

type Props = { minutes: number; onChange: (minutes: number) => void; accessibilityLabel?: string; style?: object }

/** Minutes, or m:ss for seconds ("3:20"). Keeps what's typed until it reads as a duration. */
export function DurationInput({ minutes, onChange, accessibilityLabel, style }: Props) {
  const [text, setText] = useState(Number.isInteger(minutes) ? String(minutes) : formatDuration(minutes))
  return (
    <Input
      style={style}
      value={text}
      keyboardType="numbers-and-punctuation"
      accessibilityLabel={accessibilityLabel}
      onChangeText={(t) => {
        setText(t)
        const m = parseDuration(t)
        if (m !== null && m > 0) onChange(m)
      }}
    />
  )
}

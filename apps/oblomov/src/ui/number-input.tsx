import { Input } from "neobrutalism-native"
import { useState } from "react"

type Props = { value: number; min: number; max: number; onChange: (n: number) => void; accessibilityLabel: string }

/** A whole number from min to max. The box can be empty while typing; the last number is kept until a new one is typed. */
export function NumberInput({ value, min, max, onChange, accessibilityLabel }: Props) {
  const [text, setText] = useState(String(value))
  return (
    <Input
      style={{ width: 64 }}
      keyboardType="number-pad"
      accessibilityLabel={accessibilityLabel}
      value={text}
      onChangeText={(t) => {
        setText(t)
        const n = parseInt(t, 10)
        if (!isNaN(n)) onChange(Math.min(max, Math.max(min, n)))
      }}
      onBlur={() => setText(String(value))}
    />
  )
}

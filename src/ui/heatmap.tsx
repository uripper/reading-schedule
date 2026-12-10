import { Text } from "neobrutalism-native"
import { Pressable, StyleSheet, View } from "react-native"
import { range, shift, weekStart } from "@/domain/dates"
import { levelOn } from "@/domain/progress"
import { isScheduled } from "@/domain/schedule"
import type { DateKey, Habit, HabitLog } from "@/domain/types"
import { DAY_SHORT } from "./labels"
import { ink, paper } from "./theme"

const CELL = 16

type Props = {
  habit: Habit
  log: HabitLog
  today: DateKey
  weeks?: number
  selected?: DateKey
  onSelect?: (day: DateKey) => void
}

/** GitHub-style grid: columns are weeks (Mon → Sun), half tint = tiny, full = stretch. Tap a square to pick that day. */
export function Heatmap({ habit, log, today, weeks = 16, selected, onSelect }: Props) {
  const start = shift(weekStart(today), -7 * (weeks - 1))
  const days = range(start, shift(start, weeks * 7 - 1))
  const cols = Array.from({ length: weeks }, (_, w) => days.slice(w * 7, w * 7 + 7))

  const fill = (d: DateKey) => {
    if (d > today || d < habit.startDate) return "transparent"
    const lvl = levelOn(habit, log, d)
    if (lvl > 0) return habit.color
    if (lvl === 0) return habit.color + "80"
    return isScheduled(habit, d) && !log[d]?.skipped ? paper : "#00000014"
  }

  return (
    <View style={styles.wrap}>
      <View style={styles.col}>
        {[1, 3, 5].map((d) => (
          <Text key={d} size="xs" style={[styles.dayLabel, { top: ((d + 6) % 7) * (CELL + 3) }]}>
            {DAY_SHORT[d]}
          </Text>
        ))}
      </View>
      {cols.map((col, i) => (
        <View key={i} style={styles.col}>
          {col.map((d) => {
            const loggable = d <= today
            return (
              <Pressable
                key={d}
                disabled={!loggable || !onSelect}
                onPress={() => onSelect?.(d)}
                accessibilityLabel={loggable ? `Edit day ${d}` : undefined}
                style={[styles.cell, { backgroundColor: fill(d) }, d > today && styles.future, d === selected && styles.selected]}
              />
            )
          })}
        </View>
      ))}
    </View>
  )
}

const styles = StyleSheet.create({
  wrap: { flexDirection: "row", gap: 3, paddingLeft: 22 },
  col: { gap: 3 },
  cell: { width: CELL, height: CELL, borderWidth: 1.5, borderColor: ink, borderRadius: 3 },
  future: { borderColor: "transparent" },
  selected: { borderWidth: 3 },
  dayLabel: { position: "absolute", left: -22, fontSize: 10, lineHeight: CELL },
})

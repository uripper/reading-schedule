import { Text } from "neobrutalism-native"
import { Pressable, StyleSheet, View } from "react-native"
import { stepLabel } from "@/domain/chain"
import { doneOn } from "@/domain/progress"
import { isDue, isShown } from "@/domain/schedule"
import type { Chain, DateKey, Habit, Step } from "@/domain/types"
import { useStore } from "@/state/store"
import { Icon } from "./bits"
import { HabitCard } from "./habit-card"
import { ink } from "./theme"

/** A plain step (not a habit). Tick it off to keep your place; it isn't tracked. */
function NoteStep({ text, day, stepId }: { text: string; day: DateKey; stepId: string }) {
  const done = useStore((s) => s.doneSteps[day]?.includes(stepId) ?? false)
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked: done }}
      accessibilityLabel={text}
      onPress={() => useStore.getState().tickStep(day, stepId)}
      style={[styles.note, done && styles.noteDone]}
    >
      <Icon name={done ? "check-square" : "square"} size={16} />
      <Text size="sm" style={done && { textDecorationLine: "line-through" }}>
        {text}
      </Text>
    </Pressable>
  )
}

const Arrow = () => (
  <View style={styles.arrow}>
    <Icon name="arrow-down" size={16} />
  </View>
)

/** A chain's steps for today, in order. The first unfinished habit is outlined. Its title is the Group around it. */
export function ChainView({ chain, habits, day }: { chain: Chain; habits: Habit[]; day: DateKey }) {
  const log = useStore((s) => s.log)
  const habitOf = (s: Step) => (s.type === "habit" ? habits.find((h) => h.id === s.habitId) : undefined)
  const steps = chain.steps.filter((s) => {
    const h = habitOf(s)
    return s.type === "note" || (h && !h.archived && isShown(h, day, log[h.id] ?? {}))
  })
  const nextId = steps.find((s) => {
    const h = habitOf(s)
    return h && isDue(h, day, log[h.id] ?? {}) && !doneOn(h, log[h.id] ?? {}, day)
  })?.id

  return (
    <View>
      {steps.map((s, i) => {
        const h = habitOf(s)
        const prev = steps[i - 1]
        return (
          <View key={s.id}>
            {i > 0 && <Arrow />}
            {h ? (
              <HabitCard habit={h} day={day} anchor={prev && stepLabel(prev, habits)} next={s.id === nextId} />
            ) : (
              <NoteStep text={stepLabel(s, habits)} day={day} stepId={s.id} />
            )}
          </View>
        )
      })}
    </View>
  )
}

const styles = StyleSheet.create({
  note: {
    borderWidth: 2,
    borderStyle: "dashed",
    borderColor: ink,
    borderRadius: 6,
    paddingVertical: 8,
    paddingHorizontal: 12,
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  noteDone: { opacity: 0.6 },
  arrow: { paddingLeft: 14, paddingVertical: 4 },
})

import { router } from "expo-router"
import { Badge, Button, Heading, Surface, Text, ToggleGroup, ToggleGroupItem } from "neobrutalism-native"
import { Pressable, StyleSheet, View } from "react-native"
import { isMixed, levelKind, tapLevel } from "@/domain/levels"
import { isFinished } from "@/domain/progress"
import { needsCheck } from "@/domain/stats"
import { periodProgress, streaks } from "@/domain/streak"
import type { DateKey, Habit } from "@/domain/types"
import { useStore } from "@/state/store"
import { Icon } from "./bits"
import { controls } from "./controls"
import { levelName, levelText, streakShort } from "./labels"
import { ink, paper } from "./theme"
import { useHabitDay } from "./use-habit"

type Props = { habit: Habit; day: DateKey; anchor?: string; next?: boolean }

export function HabitCard({ habit, day, anchor, next }: Props) {
  const log = useStore((s) => s.log[habit.id]) ?? {}
  const { done, level, check, skip } = useHabitDay(habit, day)
  const skipped = !!log[day]?.skipped
  const Control = controls[levelKind(habit, 0)]
  const Measure = isMixed(habit) ? controls[habit.kind] : null
  const streak = streaks(habit, log, day)
  const goal = periodProgress(habit, log, day)
  /** Ticked stretches show as a row of levels once the tiny version is done; every level reached is filled. */
  const ladder = done && habit.levels.length > 1 && levelKind(habit, 0) === "check"
  const reached = habit.levels.map((_, i) => String(i)).slice(0, level + 1)
  const tap = (next: string[]) => {
    const i = Number(next.find((v) => !reached.includes(v)) ?? reached.find((v) => !next.includes(v)))
    check(tapLevel(level, i))
  }
  const finished = isFinished(habit, log, day)

  return (
    <Surface
      shadow={!finished}
      style={[styles.card, { backgroundColor: finished ? habit.color : paper }, next && styles.next]}
    >
      <View style={styles.row}>
        <Pressable style={{ flex: 1, gap: 4 }} onPress={() => router.push(`/habit/${habit.id}`)}>
          <Heading size="lg" style={finished && styles.doneText}>
            {habit.name}
          </Heading>
          {anchor ? (
            <Text size="xs" numberOfLines={1}>
              {habit.pearl ? "◆ " : ""}After: {anchor}
            </Text>
          ) : null}
          <View style={styles.meta}>
            {streak.current > 0 && (
              <Badge variant="neutral">
                <Icon name="zap" size={12} />
                <Text size="xs">
                  {streak.current}
                  {streakShort[streak.unit]}
                </Text>
              </Badge>
            )}
            {goal && <Badge variant="neutral">{`${goal.done}/${goal.times} this ${goal.unit}`}</Badge>}
            {!ladder && level > 0 && <Badge>{levelName(level)}</Badge>}
            {skipped && <Badge variant="neutral">Skipped</Badge>}
            {needsCheck(habit, log, day) && (
              <Badge style={{ backgroundColor: "#FF4D50" }} accessibilityLabel="Missed 2 of the last 3 days">
                <Icon name="alert-triangle" size={12} />
                <Text size="xs">Missed 2 of 3</Text>
              </Badge>
            )}
          </View>
        </Pressable>
        {skipped ? (
          <Button variant="neutral" size="sm" onPress={() => skip(false)}>
            Unskip
          </Button>
        ) : (
          <Control habit={habit} day={day} />
        )}
      </View>
      {ladder && (
        <ToggleGroup multiple value={reached} onValueChange={tap} variant="outline" spacing={2} style={styles.wrap}>
          {habit.levels.map((_, i) => (
            <ToggleGroupItem key={i} value={String(i)} disabled={levelKind(habit, i) !== "check"}>
              {levelText(habit, i) || levelName(i)}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      )}
      {done && Measure && <Measure habit={habit} day={day} />}
    </Surface>
  )
}

const styles = StyleSheet.create({
  card: { borderWidth: 2, borderColor: ink, borderRadius: 6, padding: 14, gap: 10 },
  next: { borderWidth: 3 },
  row: { flexDirection: "row", alignItems: "center", gap: 12 },
  wrap: { flexWrap: "wrap" },
  meta: { flexDirection: "row", gap: 6, flexWrap: "wrap" },
  doneText: { textDecorationLine: "line-through" },
})

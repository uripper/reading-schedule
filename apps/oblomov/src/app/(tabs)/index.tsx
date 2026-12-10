import { format } from "date-fns"
import { router } from "expo-router"
import { Button, Empty, EmptyContent, EmptyTitle, Progress, Surface, Text } from "neobrutalism-native"
import { Pressable, StyleSheet, View } from "react-native"
import { fromKey } from "@/domain/dates"
import { byPlan } from "@/domain/plans"
import { isFinished } from "@/domain/progress"
import { isShown, nextDue } from "@/domain/schedule"
import { dayProgress } from "@/domain/stats"
import type { DateKey, Habit } from "@/domain/types"
import { useStore } from "@/state/store"
import { Fab } from "@/ui/bits"
import { ChainView } from "@/ui/chain-view"
import { RunningTimer } from "@/ui/controls"
import { Group } from "@/ui/group"
import { HabitCard } from "@/ui/habit-card"
import { dayText } from "@/ui/labels"
import { Screen } from "@/ui/screen"
import { ink, paper, theme } from "@/ui/theme"
import { useToday } from "@/ui/use-today"

/** A habit that isn't on Today, and the next day it will be. */
function LaterRow({ habit, day }: { habit: Habit; day: DateKey }) {
  const log = useStore((s) => s.log[habit.id]) ?? {}
  const next = nextDue(habit, day, log)
  return (
    <Pressable onPress={() => router.push(`/habit/${habit.id}`)}>
      <Surface style={styles.later}>
        <Text weight="heading" style={{ flex: 1 }} numberOfLines={1}>
          {habit.name}
        </Text>
        {next && <Text size="sm">{`Next: ${dayText(next)}`}</Text>}
      </Surface>
    </Pressable>
  )
}

/**
 * Today, top to bottom: a bar of running timers (cards stay where they are), chains (in step order), then habits grouped by plan, then habits with no plan, then (folded) the habits that aren't due today.
 * Skipped and already-met weekly habits stay listed (to undo or log extra) but don't count toward progress.
 */
export default function Today() {
  const day = useToday()
  const { habits, chains, aspirations, log, timers } = useStore()
  const active = habits.filter((h) => !h.archived)
  const shown = active.filter((h) => isShown(h, day, log[h.id] ?? {}))
  const later = active.filter((h) => !shown.includes(h))
  const total = dayProgress(active, log, day)
  const finished = (h: Habit) => isFinished(h, log[h.id] ?? {}, day)
  const allFinished = (hs: Habit[]) => hs.every(finished)
  const unfinishedFirst = (hs: Habit[]) => [...hs].sort((a, b) => Number(finished(a)) - Number(finished(b)))

  // Any running timer, even one started on an earlier day or for an unscheduled habit, so it can always be stopped.
  const running = active.filter((h) => timers[h.id] !== undefined)
  const chained = new Set(chains.flatMap((c) => c.steps.flatMap((s) => (s.type === "habit" ? [s.habitId] : []))))
  const chainGroups = chains
    .map((chain) => ({ chain, habits: shown.filter((h) => chain.steps.some((s) => s.type === "habit" && s.habitId === h.id)) }))
    .filter((g) => g.habits.length)
  const planGroups = byPlan(
    shown.filter((h) => !chained.has(h.id)),
    aspirations,
  )
  const noPlanTitle = aspirations.length ? "No plan" : chainGroups.length ? "Other" : ""
  const newHabit = () => router.push("/habit/edit")

  return (
    <Screen
      title="Today"
      subtitle={format(fromKey(day), "EEEE d MMMM")}
      overlay={active.length > 0 && <Fab onPress={newHabit} label="New habit" />}
    >
      {active.length === 0 ? (
        <Empty>
          <EmptyTitle>No habits yet</EmptyTitle>
          <EmptyContent>
            <Button onPress={newHabit}>New habit</Button>
          </EmptyContent>
        </Empty>
      ) : (
        <>
          {total.due > 0 && (
            <View style={{ gap: 6 }}>
              <Progress value={total.done} max={total.due} />
              <Text size="xs">
                {total.done}/{total.due} done
              </Text>
            </View>
          )}
          {running.length > 0 && (
            <Surface shadow style={styles.bar} accessibilityLabel="Timers running">
              {running.map((h) => (
                <RunningTimer key={h.id} habit={h} day={day} />
              ))}
            </Surface>
          )}
          {chainGroups.map(({ chain, habits: hs }) => (
            <Group key={chain.id} id={chain.id} title={chain.name} progress={dayProgress(hs, log, day)} finished={allFinished(hs)}>
              <ChainView chain={chain} habits={active} day={day} />
            </Group>
          ))}
          {planGroups.map(({ plan, habits: hs }) => (
            <Group
              key={plan?.id ?? "none"}
              id={plan?.id ?? "none"}
              title={plan?.text ?? noPlanTitle}
              progress={dayProgress(hs, log, day)}
              finished={allFinished(hs)}
            >
              {unfinishedFirst(hs).map((h) => (
                <HabitCard key={h.id} habit={h} day={day} anchor={h.anchor} />
              ))}
            </Group>
          ))}
          {shown.length === 0 && <Text weight="heading">Nothing today</Text>}
          {later.length > 0 && (
            <Group id="later" title="Not today" progress={{ done: 0, due: 0 }} finished>
              {later.map((h) => (
                <LaterRow key={h.id} habit={h} day={day} />
              ))}
            </Group>
          )}
        </>
      )}
    </Screen>
  )
}

const styles = StyleSheet.create({
  later: { flexDirection: "row", alignItems: "center", gap: 10, padding: 12, borderWidth: 2, borderColor: ink, borderRadius: 6, backgroundColor: paper },
  bar: { borderWidth: 2, borderColor: ink, borderRadius: 6, padding: 12, gap: 8, backgroundColor: theme.colors.main },
})

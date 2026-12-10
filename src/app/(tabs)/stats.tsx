import { format } from "date-fns"
import { router } from "expo-router"
import { BarChart, Button, ChartContainer, type ChartConfig, Surface, Text, toast } from "neobrutalism-native"
import { useState } from "react"
import { Pressable, Share, StyleSheet, View } from "react-native"
import { fromKey } from "@/domain/dates"
import type { Backup } from "@/domain/backup"
import { toCsv } from "@/domain/export"
import { completionRate, dayHistory, rateDays } from "@/domain/stats"
import { streaks } from "@/domain/streak"
import type { Habit } from "@/domain/types"
import { useStore } from "@/state/store"
import { pickBackup, shareBackup } from "@/services/backup"
import { resetReminders } from "@/services/reminders"
import { Section, StatTile } from "@/ui/bits"
import { Confirm } from "@/ui/confirm"
import { pct, streakShort } from "@/ui/labels"
import { Row, Screen } from "@/ui/screen"
import { ink, paper, theme } from "@/ui/theme"
import { useToday } from "@/ui/use-today"

const chartConfig: ChartConfig = {
  done: { label: "Done", color: theme.colors.main },
  missed: { label: "Missed", color: paper },
}

function HabitRow({ habit, day }: { habit: Habit; day: string }) {
  const log = useStore((s) => s.log[habit.id]) ?? {}
  const s = streaks(habit, log, day)
  return (
    <Pressable onPress={() => router.push(`/habit/${habit.id}`)}>
      <Surface shadow style={styles.row}>
        <View style={[styles.swatch, { backgroundColor: habit.color }]} />
        <Text weight="heading" style={{ flex: 1 }} numberOfLines={1}>
          {habit.name}
        </Text>
        <Text size="sm">
          {s.current}
          {streakShort[s.unit]}
        </Text>
        <Text size="sm" weight="heading" style={{ width: 44, textAlign: "right" }}>
          {pct(completionRate(habit, log, day))}
        </Text>
      </Surface>
    </Pressable>
  )
}

export default function Stats() {
  const day = useToday()
  const { habits, log, restore } = useStore()
  const [pending, setPending] = useState<Backup | null>(null)
  const apply = (data: Backup) => {
    restore(data)
    resetReminders(data.habits, data.log)
  }
  const pick = async () => {
    try {
      const data = await pickBackup()
      if (!data) return
      if (habits.length) setPending(data)
      else apply(data)
    } catch {
      toast.error("That file isn't a habit backup.")
    }
  }
  const active = habits.filter((h) => !h.archived)
  const archived = habits.filter((h) => h.archived)
  const history = dayHistory(active, log, day, 14).map((d) => ({
    day: format(fromKey(d.date), "EEEEE"),
    done: d.done,
    missed: d.scheduled - d.done,
  }))
  const best = Math.max(0, ...active.map((h) => streaks(h, log[h.id] ?? {}, day).best))
  const rated = active.filter((h) => rateDays(h) === 30)
  const avg = rated.length ? pct(rated.reduce((a, h) => a + completionRate(h, log[h.id] ?? {}, day), 0) / rated.length) : "–"

  return (
    <Screen title="Stats">
      <Row>
        <StatTile label="Best streak" value={best} color={theme.colors.main} />
        <StatTile label="Last 30 days" value={avg} />
        <StatTile label="Habits" value={active.length} />
      </Row>

      <Section title="Last 14 days">
        <Surface shadow style={styles.chart}>
          <ChartContainer config={chartConfig}>
            <BarChart data={history} dataKey="day" stacked height={180} showLegend />
          </ChartContainer>
        </Surface>
      </Section>

      {active.length > 0 && (
        <Section title="Habits" right={<Text size="xs">Streak · rate</Text>}>
          {active.map((h) => (
            <HabitRow key={h.id} habit={h} day={day} />
          ))}
        </Section>
      )}

      {archived.length > 0 && (
        <Section title="Archived">
          {archived.map((h) => (
            <HabitRow key={h.id} habit={h} day={day} />
          ))}
        </Section>
      )}

      <Section title="Data">
        {habits.length > 0 && (
          <>
            <Button variant="neutral" onPress={() => shareBackup(useStore.getState())}>
              Back up
            </Button>
            <Button variant="neutral" onPress={() => Share.share({ title: "Habits", message: toCsv(habits, log) })}>
              Export CSV
            </Button>
          </>
        )}
        <Button variant="neutral" onPress={pick}>
          Restore
        </Button>
        <Text size="xs" style={{ opacity: 0.6 }}>
          Back up saves a file you can restore on another phone.
        </Text>
      </Section>
      <Confirm
        title="Replace all habits and history with this backup?"
        action="Restore"
        open={!!pending}
        onOpenChange={(o) => !o && setPending(null)}
        onConfirm={() => pending && apply(pending)}
      />
    </Screen>
  )
}

const styles = StyleSheet.create({
  chart: { padding: 12, borderWidth: 2, borderColor: ink, borderRadius: 6, backgroundColor: paper },
  row: { flexDirection: "row", alignItems: "center", gap: 10, padding: 12, borderWidth: 2, borderColor: ink, borderRadius: 6, backgroundColor: paper },
  swatch: { width: 18, height: 18, borderWidth: 2, borderColor: ink, borderRadius: 4 },
})

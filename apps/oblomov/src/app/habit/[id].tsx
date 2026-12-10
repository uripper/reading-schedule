import { format } from "date-fns"
import { router, Stack, useLocalSearchParams } from "expo-router"
import { useState } from "react"
import {
  Button,
  Card,
  CardContent,
  Heading,
  Progress,
  Text,
} from "neobrutalism-native"
import { View } from "react-native"
import { fromKey, shift } from "@/domain/dates"
import { anchorFor, recipe } from "@/domain/chain"
import { REHEARSAL_GOAL } from "@/domain/focus"
import { levelKind } from "@/domain/levels"
import { completionRate, needsCheck, rateDays } from "@/domain/stats"
import { streaks } from "@/domain/streak"
import { syncReminders } from "@/services/reminders"
import { useStore } from "@/state/store"
import { Icon, Section, StatTile } from "@/ui/bits"
import { Confirm } from "@/ui/confirm"
import { DayControl } from "@/ui/controls"
import { celebrate } from "@/ui/celebrate"
import { Heatmap } from "@/ui/heatmap"
import { levelName, levelText, pct, scheduleText } from "@/ui/labels"
import { Row, Screen } from "@/ui/screen"
import { useToday } from "@/ui/use-today"

export default function HabitDetail() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const day = useToday()
  const { habits, chains, saveHabit, deleteHabit, rehearse, moveToTop } = useStore()
  const [picked, setPicked] = useState(day)
  const log = useStore((s) => s.log[id]) ?? {}
  const habit = habits.find((h) => h.id === id)
  if (!habit) return null

  const anchor = anchorFor(habit, chains, habits)
  const r = recipe(anchor, levelKind(habit, 0) === "check" ? habit.levels[0].label : `${habit.name} (${levelText(habit, 0)})`)
  const s = streaks(habit, log, day)
  const unit = `${s.unit}s`
  const skipped = !!log[picked]?.skipped
  const edit = () => router.push({ pathname: "/habit/edit", params: { id } })
  const skipPicked = (on: boolean) => {
    useStore.getState().skip(habit.id, picked, on)
    syncReminders()
  }
  const archive = () => {
    const next = { ...habit, archived: !habit.archived }
    saveHabit(next)
    syncReminders()
  }

  return (
    <Screen>
      <Stack.Screen options={{ title: habit.name }} />
      <Row style={{ justifyContent: "space-between" }}>
        <Text>{scheduleText(habit.schedule)}{habit.reminder ? ` · ${habit.reminder}` : ""}</Text>
        <Button size="sm" variant="neutral" onPress={edit}>
          Edit
        </Button>
      </Row>

      {r ? (
        <Card style={{ backgroundColor: habit.color }}>
          <CardContent>
            <Heading size="xl">{r}</Heading>
            {habit.pearl && <Text size="xs">Pearl habit: the anchor is an annoyance.</Text>}
            {habit.celebration ? <Text>Then: “{habit.celebration}”</Text> : null}
          </CardContent>
        </Card>
      ) : null}

      {needsCheck(habit, log, day) && (
        <Card style={{ backgroundColor: "#FF4D50" }}>
          <CardContent style={{ gap: 10 }}>
            <Heading size="lg">Missed 2 of the last 3. What got in the way?</Heading>
            <Button variant="neutral" onPress={edit}>
              I forgot: pick a better anchor
            </Button>
            <Button variant="neutral" onPress={edit}>
              Too hard: make the tiny version smaller
            </Button>
            <Button variant="neutral" onPress={archive}>
              I don’t want it: archive
            </Button>
          </CardContent>
        </Card>
      )}

      <Row>
        <StatTile label={`Streak (${unit})`} value={s.current} color={habit.color} />
        <StatTile label={`Best (${unit})`} value={s.best} />
        <StatTile label={rateDays(habit) === 30 ? "Last 30 days" : "Last 12 months"} value={pct(completionRate(habit, log, day))} />
      </Row>

      <Section title="History">
        <Heatmap habit={habit} log={log} today={day} selected={picked} onSelect={setPicked} />
      </Section>

      <Section title="Log a day">
        <Row style={{ justifyContent: "space-between" }}>
          <Button
            size="icon-sm"
            variant="neutral"
            accessibilityLabel="Previous day"
            disabled={picked <= shift(day, -365)}
            onPress={() => setPicked(shift(picked, -1))}
          >
            <Icon name="chevron-left" />
          </Button>
          <Text weight="heading">{picked === day ? "Today" : format(fromKey(picked), "EEE d MMM")}</Text>
          <Button
            size="icon-sm"
            variant="neutral"
            accessibilityLabel="Next day"
            disabled={picked >= day}
            onPress={() => setPicked(shift(picked, 1))}
          >
            <Icon name="chevron-right" />
          </Button>
        </Row>
        <Row style={{ justifyContent: "space-between" }}>
          {skipped ? <Text>Skipped</Text> : <DayControl habit={habit} day={picked} />}
          <Button variant="neutral" size="sm" onPress={() => skipPicked(!skipped)}>
            {skipped ? "Unskip day" : "Skip day"}
          </Button>
        </Row>
        <Text size="xs" style={{ opacity: 0.6 }}>
          Skip a day for any reason. It won’t count for or against your streak.
        </Text>
      </Section>

      <Section title="Tiny version and stretches">
        {habit.levels.map((_, i) => (
          <Row key={i}>
            <Text size="xs" style={{ width: 64 }}>
              {levelName(i)}
            </Text>
            <Text weight="heading">{levelText(habit, i)}</Text>
          </Row>
        ))}
      </Section>

      {r ? (
        <Section title="Rehearse">
          <Text size="sm">Practice 7 times: do your anchor, then the tiny version, then celebrate.</Text>
          <Progress value={Math.min(habit.rehearsals, REHEARSAL_GOAL)} max={REHEARSAL_GOAL} />
          <Row style={{ justifyContent: "space-between" }}>
            <Text>
              {habit.rehearsals}/{REHEARSAL_GOAL}
            </Text>
            <Button
              onPress={() => {
                rehearse(habit.id)
                celebrate(habit.celebration)
              }}
            >
              Practiced once
            </Button>
          </Row>
        </Section>
      ) : null}

      <View style={{ gap: 10, marginTop: 8 }}>
        {habits[0].id !== habit.id && (
          <Button variant="neutral" onPress={() => moveToTop(habit.id)}>
            Move to top
          </Button>
        )}
        <Button variant="neutral" onPress={archive}>
          {habit.archived ? "Unarchive" : "Archive"}
        </Button>
        <Confirm
          title={`Delete ${habit.name} and its history?`}
          onConfirm={() => {
            router.back()
            deleteHabit(habit.id)
            syncReminders()
          }}
        >
          <Button variant="neutral">Delete</Button>
        </Confirm>
      </View>
    </Screen>
  )
}

import {
  Button,
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Input,
  Text,
} from "neobrutalism-native"
import { router } from "expo-router"
import { useEffect, useState, type ComponentType, type ReactNode } from "react"
import { Pressable, StyleSheet, View } from "react-native"
import { isMixed, levelKind } from "@/domain/levels"
import { timerDay } from "@/domain/log"
import { formatDuration, isLongSession, parseDuration } from "@/domain/timer"
import type { DateKey, Habit, HabitKind } from "@/domain/types"
import { asOf } from "@/domain/versions"
import { Icon } from "./bits"
import { Confirm } from "./confirm"
import { ink, paper } from "./theme"
import { useHabitDay, useNow } from "./use-habit"
import { useToday } from "./use-today"

type Props = { habit: Habit; day: DateKey }

type AmountProps = {
  noun: string
  onAdd: (n: number) => void
  onSet: (n: number) => void
  /** How to read what was typed. Whole numbers by default; timers also take 3:20. */
  parse?: (text: string) => number | null
  children: ReactNode
}

const wholeNumber = (t: string) => (/^\d+$/.test(t.trim()) ? Number(t) : null)

/** The value on a count/timer card. Tapping it opens a box to type an amount: add it (a set of 15 reps) or set the day's total (fix a typo). */
function AmountValue({ noun, onAdd, onSet, parse = wholeNumber, children }: AmountProps) {
  const [open, setOpen] = useState(false)
  const [text, setText] = useState("")
  const n = parse(text) ?? NaN
  const valid = n >= 0
  const submit = (apply: (n: number) => void) => {
    if (valid) apply(n)
    setText("")
    setOpen(false)
  }
  return (
    <>
      <Pressable accessibilityRole="button" accessibilityLabel={`Enter ${noun}`} onPress={() => setOpen(true)} hitSlop={8}>
        {children}
      </Pressable>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Enter {noun}</DialogTitle>
          </DialogHeader>
          <Input
            value={text}
            onChangeText={setText}
            keyboardType={parse === wholeNumber ? "number-pad" : "numbers-and-punctuation"}
            placeholder="0"
            autoFocus
            onSubmitEditing={() => submit(onAdd)}
          />
          <DialogFooter>
            <Button variant="neutral" disabled={!valid} onPress={() => submit(onSet)}>
              Set total
            </Button>
            <Button disabled={!(n > 0)} onPress={() => submit(onAdd)}>
              Add
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}

function CheckControl({ habit, day }: Props) {
  const { done, check } = useHabitDay(habit, day)
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked: done }}
      accessibilityLabel={habit.name}
      onPress={() => check(done ? null : 0)}
      style={[styles.box, { backgroundColor: done ? habit.color : paper }]}
    >
      {done && <Icon name="check" size={30} />}
    </Pressable>
  )
}

function CounterControl({ habit, day }: Props) {
  const { value, target, add, setTotal, done } = useHabitDay(habit, day)
  const over = habit.kind === "limit" && !done
  return (
    <View style={styles.counter}>
      {value > 0 && (
        <Button size="icon-sm" variant="neutral" onPress={() => add(-1)} accessibilityLabel="Minus one">
          <Icon name="minus" />
        </Button>
      )}
      <AmountValue noun={habit.unit || "amount"} onAdd={add} onSet={setTotal}>
        <Text weight="heading" size="lg" style={styles.num} color={over ? "#EF4444" : undefined}>
          {value}/{target}
          <Text size="xs">{[habit.unit, habit.kind === "limit" && "max"].filter(Boolean).map((t) => ` ${t}`).join("")}</Text>
        </Text>
      </AmountValue>
      <Button size="icon" onPress={() => add(1)} accessibilityLabel="Plus one" style={{ backgroundColor: habit.color }}>
        <Icon name="plus" />
      </Button>
    </View>
  )
}

/**
 * Start / stop for a timer habit. Vibrates on each tap so it can be used without looking. Stopping a timer that ran
 * over 3 hours asks first (it was probably left running).
 */
export function TimerToggle({ habit, day, label }: Props & { label?: string }) {
  const { running, startedAt, toggleTimer, discardTimer } = useHabitDay(habit, day)
  const [ask, setAsk] = useState(0)
  const press = () => {
    const now = Date.now()
    if (running && startedAt !== undefined && isLongSession(startedAt, now)) setAsk(now - startedAt)
    else toggleTimer()
  }
  const name = label ?? (running ? "Stop timer" : "Start timer")
  return (
    <>
      <Button
        size="icon"
        onPress={press}
        accessibilityLabel={name}
        style={{ backgroundColor: running ? ink : habit.color }}
      >
        <Icon name={running ? "square" : "play"} color={running ? paper : ink} />
      </Button>
      <Confirm
        title={`${habit.name} ran for ${formatDuration(ask / 60_000)}. Keep it?`}
        action="Keep"
        cancel="Discard"
        open={ask > 0}
        onOpenChange={(o) => !o && setAsk(0)}
        onConfirm={toggleTimer}
        onCancel={discardTimer}
      />
    </>
  )
}

/** Running time of the timer for `day`, in minutes, refreshed every second. */
function useLiveTotal(habit: Habit, day: DateKey) {
  const { value, running, startedAt } = useHabitDay(habit, day)
  const now = useNow(running)
  // A timer started on an earlier day counts there, not here.
  const counts = running && startedAt !== undefined && timerDay(day, startedAt) === day && now > 0
  return counts ? value + Math.max(0, now - startedAt!) / 60_000 : value
}

function TimerControl({ habit, day }: Props) {
  const { target, add, setTotal, reachTarget } = useHabitDay(habit, day)
  const isToday = day === useToday()
  const total = useLiveTotal(habit, day)
  useEffect(() => reachTarget(total), [total, reachTarget])
  return (
    <View style={styles.counter}>
      <AmountValue noun="minutes" onAdd={add} onSet={setTotal} parse={parseDuration}>
        <Text weight="heading" size="lg" style={styles.num}>
          {formatDuration(total)}
          <Text size="xs">{` / ${targetText(target)}`}</Text>
        </Text>
      </AmountValue>
      {isToday && <TimerToggle habit={habit} day={day} />}
    </View>
  )
}

/** "10 min", or "3:20" for a target with seconds. */
export const targetText = (minutes: number) =>
  Number.isInteger(minutes) ? `${minutes} min` : formatDuration(minutes)

/** A running timer in the bar at the top of Today: its session time and Stop. */
export function RunningTimer({ habit, day }: Props) {
  const { startedAt } = useHabitDay(habit, day)
  const now = useNow(true)
  const elapsed = startedAt !== undefined && now ? Math.max(0, now - startedAt) / 60_000 : 0
  return (
    <View style={styles.counter}>
      <Pressable style={{ flex: 1 }} onPress={() => router.push(`/habit/${habit.id}`)}>
        <Text weight="heading">{`${habit.name} · ${formatDuration(elapsed)}`}</Text>
      </Pressable>
      <TimerToggle habit={habit} day={day} label={`Stop ${habit.name}`} />
    </View>
  )
}

/** One control per habit kind; add a kind by adding an entry here. */
export const controls: Record<HabitKind, ComponentType<Props>> = {
  check: CheckControl,
  count: CounterControl,
  timer: TimerControl,
  limit: CounterControl,
}

/** The tiny version's control, plus the habit's measure when its levels mix ticked and measured ones. */
export function DayControl({ habit, day }: Props) {
  const then = asOf(habit, day)
  const Tiny = controls[levelKind(then, 0)]
  const Measure = isMixed(then) ? controls[then.kind] : null
  return (
    <View style={styles.counter}>
      <Tiny habit={habit} day={day} />
      {Measure && <Measure habit={habit} day={day} />}
    </View>
  )
}

const styles = StyleSheet.create({
  box: { width: 48, height: 48, borderWidth: 2, borderColor: ink, borderRadius: 6, alignItems: "center", justifyContent: "center" },
  counter: { flexDirection: "row", alignItems: "center", gap: 8 },
  num: { minWidth: 44, textAlign: "right", textDecorationLine: "underline" },
})

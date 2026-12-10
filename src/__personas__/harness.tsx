import { router } from "expo-router"
import { act, fireEvent, renderRouter, screen, within } from "expo-router/testing-library"
import { StyleSheet } from "react-native"
import { shift } from "@/domain/dates"
import type { Habit, HabitLog } from "@/domain/types"
import { initialState, useStore, type State } from "@/state/store"

/** Every persona test runs on Wednesday 18 March 2026, 9am. */
export const TODAY = "2026-03-18"
export const ago = (n: number) => shift(TODAY, -n)

let taps = 0
export const tapCount = () => taps

type Target = Parameters<typeof fireEvent.press>[0]

/** A user tap. Counted, so tests can check how convenient a task is. */
export async function tap(target: Target) {
  taps++
  await act(async () => {
    fireEvent.press(target)
  })
  await wait(50)
}

export async function longPress(target: Target) {
  taps++
  await act(async () => {
    fireEvent(target, "longPress")
  })
  await wait(50)
}

/** Typing into a field (counted as one tap to focus it). */
export async function typeInto(input: Target, text: string) {
  taps++
  await act(async () => {
    fireEvent.changeText(input, text)
  })
}
export const type = (placeholder: string | RegExp, text: string) => typeInto(screen.getByPlaceholderText(placeholder), text)

/** Find a control by its role and visible name, the way a user sees it. */
export const button = (name: string | RegExp) => screen.getByRole("button", { name })
export const toggle = (name: string | RegExp) => screen.getByRole("togglebutton", { name })

export async function startApp(seed: Partial<State> = {}, url = "/") {
  taps = 0
  useStore.setState({ ...initialState, ...seed })
  await renderRouter("./src/app", { initialUrl: url })
}

/** Let time pass in ~16ms frames so animations, navigation and React updates settle. */
export async function wait(ms = 100) {
  for (let t = 0; t < ms; t += 16) {
    await act(async () => {
      jest.advanceTimersByTime(16)
      await Promise.resolve()
    })
  }
}

/** Move the clock forward (e.g. while a timer runs). renderRouter runs on jest's fake clock. */
export function passMinutes(m: number) {
  jest.setSystemTime(Date.now() + m * 60_000)
}

export function makeHabit(o: Partial<Habit> & Pick<Habit, "id" | "name">): Habit {
  return {
    kind: "check",
    unit: "",
    levels: [{ label: o.name, target: 1 }],
    schedule: { type: "daily" },
    anchor: "",
    pearl: false,
    celebration: "",
    reminder: null,
    color: "#FACC00",
    startDate: ago(30),
    archived: false,
    rehearsals: 0,
    ...o,
  }
}

/** History where `doneOn(daysAgo)` decides each past day. */
export function history(days: number, doneOn: (daysAgo: number) => number | null): HabitLog {
  const log: HabitLog = {}
  for (let i = 1; i <= days; i++) {
    const v = doneOn(i)
    if (v !== null) log[ago(i)] = { value: v, level: 0 }
  }
  return log
}

/** Create a habit through the real form, starting from Today. */
export async function createHabit(o: {
  name: string
  kind?: "Check" | "Count" | "Timer" | "Limit"
  tiny?: string
  target?: number
  unit?: string
  anchor?: string
  celebration?: string
  repeat?: "Daily" | "Days of the week" | "Times a week" | "Every few days" | "Monthly"
}) {
  await tap(screen.queryByLabelText("New habit") ?? button("New habit"))
  await wait(300)
  await type("Floss", o.name)
  if (o.kind && o.kind !== "Check") await tap(toggle(o.kind))
  if (o.unit) await type("glasses", o.unit)
  if (o.tiny) await type("Floss one tooth", o.tiny)
  if (o.target !== undefined) await typeInto(screen.getAllByDisplayValue("1")[0], String(o.target))
  if (o.repeat && o.repeat !== "Daily") await tap(toggle(o.repeat))
  if (o.anchor) await type("Brush my teeth", o.anchor)
  if (o.celebration) await type("Yes!", o.celebration)
  await tap(button("Save"))
  await wait(300)
}

export const state = () => useStore.getState()
export { screen, within }

/** Bottom tab bar. */
export async function goTab(name: "Today" | "Chains" | "Stats" | "Plan") {
  await tap(screen.queryAllByRole("tab", { name: new RegExp(name) })[0] ?? screen.getAllByText(name).at(-1)!)
  await wait(200)
}

/** The header back arrow. */
export async function back() {
  taps++
  await act(async () => router.back())
  await wait(300)
}

/** Open a habit's detail screen by tapping its name. */
export async function openHabit(name: string) {
  await tap(screen.getAllByText(name)[0])
  await wait(300)
}

/** The nearest value of a style key on an element or its ancestors. */
export function styleOf(el: { props: { style?: unknown }; parent: unknown } | null, key: string): unknown {
  let n = el as { props?: { style?: unknown }; parent?: unknown } | null
  while (n) {
    const st = StyleSheet.flatten(n.props?.style as never) as Record<string, unknown> | undefined
    if (st && st[key] !== undefined) return st[key]
    n = n.parent as typeof n
  }
  return undefined
}

/** Seed a habit's log for specific days. */
export const logFor = (days: number[], value = 1) =>
  Object.fromEntries(days.map((d) => [ago(d), { value, level: 0 }]))

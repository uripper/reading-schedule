import * as Haptics from "expo-haptics"
import * as KeepAwake from "expo-keep-awake"
import * as Notifications from "expo-notifications"
import { act } from "expo-router/testing-library"
import { performance as realClock } from "perf_hooks"
import type { Aspiration, Habit } from "@/domain/types"
import { button, makeHabit, passMinutes, screen, startApp, state, tap, TODAY, typeInto } from "./harness"

/**
 * Round 5: timers. People who tap start/stop every 20 seconds, people who watch the clock, people who start it and
 * put the phone down, and the same on a Today with 56 habits.
 */

const timer = (id: string, name: string, target: number) =>
  makeHabit({ id, name, kind: "timer", levels: [{ label: "", target }] })

/** Real time passing on the phone: intervals fire and the clock moves. */
async function elapse(ms: number, step = ms) {
  for (let t = 0; t < ms; t += step)
    await act(async () => {
      jest.advanceTimersByTime(Math.min(step, ms - t))
    })
}
const at9am = () => jest.setSystemTime(new Date(2026, 2, 18, 9, 0))
const start = () => tap(screen.getByLabelText("Start timer"))
const stop = () => tap(screen.getByLabelText("Stop timer"))
const minutes = (id: string) => state().log[id]?.[TODAY]?.value ?? 0
const anyHaptic = () =>
  jest.mocked(Haptics.impactAsync).mock.calls.length +
  jest.mocked(Haptics.selectionAsync).mock.calls.length +
  jest.mocked(Haptics.notificationAsync).mock.calls.length

// 56 habits: 4 plans of 14, Meditate (a timer) 6th in "Sleep better".
function bigDay() {
  const habits: Habit[] = []
  const aspirations: Aspiration[] = []
  for (const plan of ["Health", "Sleep better", "Work", "Home"]) {
    const mine = Array.from({ length: 14 }, (_, i) => makeHabit({ id: `${plan}${i}`, name: `${plan} ${i + 1}` }))
    if (plan === "Sleep better") mine[5] = timer("m", "Meditate", 10)
    habits.push(...mine)
    aspirations.push({
      id: plan,
      text: plan,
      behaviors: mine.map((h) => ({ id: `b${h.id}`, text: h.name, impact: "high", ease: "easy", habitId: h.id })),
    })
  }
  return { habits, aspirations }
}
const names = (habits: Habit[]) => new RegExp(`^(${habits.map((h) => h.name).join("|")})$`)
const order = (habits: Habit[]) => screen.queryAllByText(names(habits)).map((n) => n.props.children as string)

describe("Dev, plank holds (20 s on, 10 s rest, 30 rounds)", () => {
  it("gets credit for the 10 minutes he held", async () => {
    await startApp({ habits: [timer("p", "Plank", 5)] })
    at9am()
    for (let i = 0; i < 30; i++) {
      await start()
      await elapse(20_000, 1000)
      await stop()
      await elapse(10_000, 1000)
    }
    process.stdout.write(`[plank] 30 × 20 s logged as ${minutes("p")} min\n`)
    expect(minutes("p")).toBeGreaterThanOrEqual(9)
  })

  it("doesn't lose the seconds of longer sets (3 × 1 min 50 s)", async () => {
    await startApp({ habits: [timer("p", "Plank", 5)] })
    at9am()
    for (let i = 0; i < 3; i++) {
      await start()
      await elapse(110_000, 1000)
      await stop()
    }
    process.stdout.write(`[sets] 3 × 1:50 logged as ${minutes("p")} min\n`)
    expect(minutes("p")).toBeGreaterThanOrEqual(5)
  })

  it("still sees the seconds he did after stopping", async () => {
    await startApp({ habits: [timer("p", "Plank", 5)] })
    at9am()
    await start()
    await elapse(20_000, 1000)
    await stop()
    expect(screen.queryByText(/0:20/)).toBeTruthy()
  })

  it("feels each start and stop without looking", async () => {
    await startApp({ habits: [timer("p", "Plank", 5)] })
    at9am()
    jest.clearAllMocks()
    await start()
    expect(anyHaptic()).toBeGreaterThan(0)
  })
})

describe("Priya, watching her meditation timer", () => {
  it("is told the moment she reaches her 10 minutes, without stopping", async () => {
    await startApp({ habits: [timer("m", "Meditate", 10)] })
    at9am()
    await start()
    jest.mocked(Haptics.notificationAsync).mockClear()
    await elapse(10 * 60_000 + 2000, 1000)
    expect(Haptics.notificationAsync).toHaveBeenCalled()
  })

  it("keeps the screen on while she watches it", async () => {
    await startApp({ habits: [timer("m", "Meditate", 10)] })
    at9am()
    jest.clearAllMocks()
    await start()
    const calls = jest.mocked(KeepAwake.useKeepAwake).mock.calls.length + jest.mocked(KeepAwake.activateKeepAwakeAsync).mock.calls.length
    expect(calls).toBeGreaterThan(0)
  })

  it("gets a notification at 10 minutes when the phone is locked", async () => {
    await startApp({ habits: [timer("m", "Meditate", 10)] })
    at9am()
    jest.mocked(Notifications.scheduleNotificationAsync).mockClear()
    await start()
    await elapse(500, 100)
    const dates = jest.mocked(Notifications.scheduleNotificationAsync).mock.calls.map((c) => +(c[0].trigger as { date: Date }).date)
    const due = +new Date(2026, 2, 18, 9, 10)
    expect(dates.some((d) => Math.abs(d - due) < 60_000)).toBe(true)
  })

  it("isn't credited or celebrated for an accidental start", async () => {
    await startApp({ habits: [timer("m", "Meditate", 10)] })
    at9am()
    jest.mocked(Haptics.notificationAsync).mockClear()
    await start()
    await elapse(3000, 1000)
    await stop()
    expect(minutes("m")).toBe(0)
    expect(Haptics.notificationAsync).not.toHaveBeenCalled()
  })
})

describe("Omar, forgot the timer running all day", () => {
  it("is asked before 8 hours are logged", async () => {
    await startApp({ habits: [timer("r", "Read", 20)] })
    at9am()
    await start()
    passMinutes(8 * 60)
    await stop()
    expect(screen.queryByText("Read ran for 8:00:00. Keep it?")).toBeTruthy()
    await tap(button("Discard"))
    expect(minutes("r")).toBe(0)
    expect(state().timers.r).toBeUndefined()
  })
})

describe("Sam, timing rest between sets on a 56-habit Today", () => {
  it("finds Stop where Start was (the card doesn't jump)", async () => {
    const { habits, aspirations } = bigDay()
    await startApp({ habits, aspirations })
    at9am()
    const before = order(habits).indexOf("Meditate")
    await start()
    const after = order(habits).indexOf("Meditate")
    process.stdout.write(`[jump] Meditate card: position ${before} → ${after}\n`)
    expect(after).toBe(before)
  })

  it("gets an instant response to 30 quick start/stops", async () => {
    const { habits, aspirations } = bigDay()
    await startApp({ habits, aspirations })
    at9am()
    const t = realClock.now()
    for (let i = 0; i < 15; i++) {
      await start()
      await elapse(20_000, 20_000)
      await stop()
    }
    const per = (realClock.now() - t) / 30
    process.stdout.write(`[toggle] ${per.toFixed(0)} ms per start/stop on 56 habits\n`)
    expect(per).toBeLessThan(100)
  })

  it("doesn't slow Today down while a timer ticks", async () => {
    const { habits, aspirations } = bigDay()
    await startApp({ habits, aspirations })
    at9am()
    const idle = realClock.now()
    await elapse(60_000, 1000)
    const base = (realClock.now() - idle) / 60
    await start()
    const t = realClock.now()
    await elapse(60_000, 1000)
    const per = (realClock.now() - t) / 60 - base
    process.stdout.write(`[tick] ${per.toFixed(1)} ms per second of a running timer on 56 habits (beyond ${base.toFixed(1)} ms idle)\n`)
    expect(per).toBeLessThan(16)
  })
})

describe("Ana, logging yesterday's practice", () => {
  it("types 3:20 for yesterday instead of getting a timer that would run for today", async () => {
    await startApp({ habits: [timer("g", "Guitar", 10)] }, "/habit/g")
    await tap(button("Previous day"))
    expect(screen.queryByLabelText("Start timer")).toBeNull()
    await tap(screen.getByLabelText("Enter minutes"))
    await typeInto(screen.getByPlaceholderText("0"), "3:20")
    await tap(button("Set total"))
    expect(state().log.g?.["2026-03-17"]?.value).toBeCloseTo(200 / 60)
  })
})

describe("Dev, a target with seconds", () => {
  it("sets a 3:20 plank target", async () => {
    await startApp({ habits: [timer("p", "Plank", 5)] }, "/habit/edit?id=p")
    await typeInto(screen.getByLabelText("Tiny"), "3:20")
    await tap(button("Save"))
    expect(state().habits[0].levels[0].target).toBeCloseTo(200 / 60)
  })
})

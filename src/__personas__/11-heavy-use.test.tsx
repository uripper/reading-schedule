import * as DocumentPicker from "expo-document-picker"
import { File } from "expo-file-system"
import * as Notifications from "expo-notifications"
import { toBackup } from "@/domain/backup"
import { performance as realClock } from "perf_hooks"
import {
  ago,
  back,
  button,
  createHabit,
  goTab,
  history,
  logFor,
  makeHabit,
  openHabit,
  screen,
  startApp,
  state,
  tap,
  tapCount,
  toggle,
  typeInto,
  wait,
} from "./harness"

/**
 * Round 2: the same ten people, a month or more in. More habits, more history, edits along the way,
 * mis-taps, and every part of the app. Today is Wed 18 Mar 2026.
 */

const names = (re: RegExp) => screen.getAllByText(re).map((n) => n.props.children as string)

describe("Maya, now with 12 habits", () => {
  const twelve = Array.from({ length: 12 }, (_, i) => makeHabit({ id: `h${i}`, name: `Habit ${String.fromCharCode(65 + i)}` }))

  it("can put her most important habit first on Today", async () => {
    await startApp({ habits: twelve })
    await openHabit("Habit L")
    await tap(button("Move to top"))
    await back()
    expect(names(/^Habit [A-L]$/)[0]).toBe("Habit L")
  })

  it("sees finished habits move out of the way", async () => {
    await startApp({ habits: twelve.slice(0, 3) })
    await tap(screen.getByRole("checkbox", { name: "Habit A" }))
    expect(names(/^Habit [ABC]$/)).toEqual(["Habit B", "Habit C", "Habit A"])
  })
})

describe("Dev, a month in", () => {
  const pushups = makeHabit({ id: "p", name: "Push-ups", kind: "count", unit: "reps", levels: [{ label: "", target: 10 }] })

  it("raises his target from 10 to 20 without losing his past streak", async () => {
    await startApp({ habits: [pushups], log: { p: history(30, () => 12) } })
    expect(screen.getByText("30d")).toBeTruthy()
    await openHabit("Push-ups")
    await tap(button("Edit"))
    await wait(300)
    await typeInto(screen.getByDisplayValue("10"), "20")
    await tap(button("Save"))
    await back()
    expect(screen.getByText("30d")).toBeTruthy()
  })

  it("fixes a typo (150 instead of 15) in 3 taps or fewer", async () => {
    await startApp({ habits: [pushups], log: { p: { [ago(0)]: { value: 150 } } } })
    await tap(screen.getByLabelText("Enter reps"))
    await typeInto(screen.getByPlaceholderText("0"), "15")
    await tap(button("Set total"))
    expect(state().log.p[ago(0)].value).toBe(15)
    expect(tapCount()).toBeLessThanOrEqual(3)
  })
})

describe("Priya, a month in", () => {
  it("can fix a timer she forgot to stop (8 hours logged)", async () => {
    const meditate = makeHabit({ id: "m", name: "Meditate", kind: "timer", levels: [{ label: "", target: 10 }] })
    await startApp({ habits: [meditate], log: { m: { [ago(0)]: { value: 480 } } } })
    await tap(screen.getByLabelText("Enter minutes"))
    await typeInto(screen.getByPlaceholderText("0"), "12")
    await tap(button("Set total"))
    expect(state().log.m[ago(0)].value).toBe(12)
  })
})

describe("Tom, tracking more", () => {
  it("gets an every-2-days reminder only on those days", async () => {
    await startApp()
    jest.mocked(Notifications.scheduleNotificationAsync).mockClear()
    await tap(button("New habit"))
    await wait(300)
    await typeInto(screen.getByPlaceholderText("Floss"), "Weigh in")
    await typeInto(screen.getByPlaceholderText("Floss one tooth"), "Step on the scale")
    await tap(toggle("Every few days"))
    await tap(screen.getAllByRole("switch")[1])
    await tap(button("Save"))
    await wait(300)
    const triggers = jest.mocked(Notifications.scheduleNotificationAsync).mock.calls.map((c) => (c[0].trigger as { type: string }).type)
    expect(triggers.length).toBeGreaterThan(0)
    expect(triggers).not.toContain("daily")
  })
})

describe("Lena, with two routines", () => {
  const stretch = makeHabit({ id: "s", name: "Stretch" })
  const morning = { id: "am", name: "Morning", steps: [{ id: "1", type: "habit" as const, habitId: "s" }] }

  it("is asked before a chain is deleted", async () => {
    await startApp({ habits: [stretch], chains: [morning] }, "/chain/am")
    await tap(button("Delete chain"))
    expect(screen.queryByText(/delete .*\?/i)).toBeTruthy()
  })

  it("doesn't get an empty 'Untitled' chain after backing out of New chain", async () => {
    await startApp({ habits: [stretch], chains: [morning] })
    await goTab("Chains")
    await tap(screen.getByLabelText("New chain"))
    await back()
    expect(screen.queryByText("Untitled")).toBeNull()
  })
})

describe("Sam, on a rest day", () => {
  it("doesn't have his weekly habit pull down today's progress once the week's goal is met", async () => {
    const gym = makeHabit({ id: "g", name: "Gym", schedule: { type: "weekly", times: 2 }, startDate: ago(20) })
    const water = makeHabit({ id: "w", name: "Water", startDate: ago(20) })
    // Gym Mon 16 + Tue 17 = 2/2 this week. Water done today.
    await startApp({ habits: [gym, water], log: { g: logFor([2, 1]), w: { [ago(0)]: { value: 1 } } } })
    expect(screen.getByText(/^(1\/1|2\/2) done$/)).toBeTruthy()
  })
})

describe("Ana, digging into everything", () => {
  it("can log yesterday for a habit she created today", async () => {
    await startApp()
    await createHabit({ name: "Read", tiny: "Read one page" })
    await openHabit("Read")
    expect(button("Previous day").props.accessibilityState?.disabled).toBeFalsy()
  })

  it("keeps her past rate when she changes a habit's schedule", async () => {
    // Done every weekday for 30 days, scheduled daily.
    const read = makeHabit({ id: "r", name: "Read", startDate: ago(29) })
    const weekdays = history(29, (d) => ([0, 6].includes(new Date(`${ago(d)}T12:00`).getDay()) ? null : 1))
    await startApp({ habits: [read], log: { r: weekdays } })
    await openHabit("Read")
    const before = screen.getByText(/^\d+%$/).props.children
    await tap(button("Edit"))
    await wait(300)
    await tap(toggle("Days of the week")) // defaults to Mon–Fri
    await tap(button("Save"))
    await wait(300)
    expect(screen.getByText(/^\d+%$/).props.children).toBe(before)
  })

  it("can restore her exported data on a new phone", async () => {
    // Her old phone's backup file.
    const backup = toBackup({ habits: [makeHabit({ id: "r", name: "Read" })], log: { r: history(10, () => 1) }, chains: [], aspirations: [], doneSteps: {} })
    jest.mocked(DocumentPicker.getDocumentAsync).mockResolvedValue({ canceled: false, assets: [{ uri: "file:///backup.json", name: "b", lastModified: 0 }] })
    jest.mocked(File).mockImplementation(() => ({ text: async () => backup }) as unknown as File)
    await startApp()
    await goTab("Stats")
    await tap(button("Restore"))
    await wait(300)
    expect(state().habits.map((h) => h.name)).toEqual(["Read"])
    expect(Object.keys(state().log.r)).toHaveLength(10)
  })

  it("gets an instant response with 30 habits and 2 years of history", async () => {
    const habits = Array.from({ length: 30 }, (_, i) => makeHabit({ id: `h${i}`, name: `H${i}`, startDate: ago(730) }))
    const log = Object.fromEntries(habits.map((h) => [h.id, history(730, () => 1)]))
    const t0 = realClock.now()
    await startApp({ habits, log })
    const open = realClock.now() - t0
    const t1 = realClock.now()
    await tap(screen.getByRole("checkbox", { name: "H0" }))
    const tapMs = realClock.now() - t1
    process.stdout.write(`[load] open Today: ${Math.round(open)}ms, one tap: ${Math.round(tapMs)}ms\n`)
    expect(tapMs).toBeLessThan(300)
  })
})

describe("Kenji, back from a holiday", () => {
  it("isn't warned about days he skipped", async () => {
    const floss = makeHabit({ id: "f", name: "Floss" })
    const skipped = { value: 0, skipped: true }
    await startApp({ habits: [floss], log: { f: { ...logFor([6, 5, 4]), [ago(3)]: skipped, [ago(2)]: skipped, [ago(1)]: skipped } } })
    expect(screen.queryByText("Missed 2 of 3")).toBeNull()
  })
})

describe("Zoe, planning several goals", () => {
  it("is asked before a goal and all its behaviors are deleted", async () => {
    await startApp({ aspirations: [{ id: "a", text: "Sleep better", behaviors: [{ id: "b", text: "Dim lights", impact: null, ease: null }] }] })
    await goTab("Plan")
    await tap(screen.getByLabelText("Delete goal"))
    expect(screen.queryByText(/delete .*\?/i)).toBeTruthy()
    expect(state().aspirations).toHaveLength(1)
  })
})

describe("Omar, busy week", () => {
  const vitamins = makeHabit({ id: "v", name: "Vitamins" })

  it("still sees a habit he skipped today, so he can undo it", async () => {
    await startApp({ habits: [vitamins] })
    await openHabit("Vitamins")
    await tap(button("Skip day"))
    await back()
    expect(screen.queryByText("Vitamins")).toBeTruthy()
  })

  it("isn't reminded about a habit he's already done today", async () => {
    await startApp({ habits: [{ ...vitamins, reminder: "20:00" }] })
    const calls = () =>
      jest.mocked(Notifications.cancelScheduledNotificationAsync).mock.calls.length +
      jest.mocked(Notifications.scheduleNotificationAsync).mock.calls.length
    const before = calls()
    await tap(screen.getByRole("checkbox", { name: "Vitamins" }))
    expect(calls()).toBeGreaterThan(before)
  })
})

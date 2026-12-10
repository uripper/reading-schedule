import * as Notifications from "expo-notifications"
import { today } from "@/domain/dates"
import type { Aspiration } from "@/domain/types"
import { button, goTab, makeHabit, screen, startApp, state, tap, wait } from "./harness"

/**
 * Round 4: what breaks trust. Things that quietly do the wrong thing, lose data, or surprise people
 * who now rely on the app every day.
 */

const scheduled = () =>
  jest.mocked(Notifications.scheduleNotificationAsync).mock.calls.map((c) => (c[0].trigger as { date: Date }).date)

describe("Lena, phone left on overnight", () => {
  it("sees Today move to the new day after midnight without restarting the app", async () => {
    await startApp({ habits: [makeHabit({ id: "s", name: "Stretch" })] })
    expect(screen.getByText("Wednesday 18 March")).toBeTruthy()
    jest.mocked(today).mockReturnValue("2026-03-19")
    await wait(61_000)
    expect(screen.queryByText("Thursday 19 March")).toBeTruthy()
  })
})

describe("Priya, meditating at night", () => {
  it("has a timer started before midnight count for the day she started it", async () => {
    const meditate = makeHabit({ id: "m", name: "Meditate", kind: "timer", levels: [{ label: "", target: 10 }] })
    const start = new Date(2026, 2, 17, 23, 50).getTime()
    jest.setSystemTime(new Date(2026, 2, 18, 0, 10))
    await startApp({ habits: [meditate], timers: { m: start } })
    await tap(screen.getAllByLabelText("Stop timer")[0])
    expect(state().log.m?.["2026-03-17"]?.value).toBe(20)
  })
})

describe("Dev, mis-tapping", () => {
  it("can undo the last habit of a plan in one tap, without it folding away first", async () => {
    const habits = [makeHabit({ id: "a", name: "Push-ups" }), makeHabit({ id: "b", name: "Plank" })]
    const fit: Aspiration = {
      id: "fit",
      text: "Get fit",
      behaviors: habits.map((h) => ({ id: h.id, text: h.name, impact: "high", ease: "easy", habitId: h.id })),
    }
    await startApp({ habits, aspirations: [fit], log: { a: { "2026-03-18": { value: 1 } } } })
    await tap(screen.getByRole("checkbox", { name: "Plank" }))
    const box = screen.queryByRole("checkbox", { name: "Plank" })
    expect(box).toBeTruthy()
    await tap(box!)
    expect(state().log.b?.["2026-03-18"]).toBeUndefined()
  })
})

describe("Zoe, tidying her plan", () => {
  const read = makeHabit({ id: "r", name: "Read in bed" })
  const sleep: Aspiration = {
    id: "s",
    text: "Sleep better",
    behaviors: [{ id: "b", text: "Read in bed", impact: "high", ease: "easy", habitId: "r" }],
  }

  it("is told the habit stays before removing a behavior that is a habit", async () => {
    await startApp({ habits: [read], aspirations: [sleep] })
    await goTab("Plan")
    await tap(screen.getByText(/Read in bed/))
    await tap(button("Remove"))
    expect(screen.queryByText(/habit stays/i)).toBeTruthy()
    expect(state().aspirations[0].behaviors).toHaveLength(1)
  })

  it("is told her habits stay when deleting a goal", async () => {
    await startApp({ habits: [read], aspirations: [sleep] })
    await goTab("Plan")
    await tap(screen.getByLabelText("Delete goal"))
    expect(screen.queryByText(/habits stay/i)).toBeTruthy()
  })
})

describe("Omar, 80 habits with reminders", () => {
  it("stays under Android's limit of 500 scheduled alarms per app", async () => {
    jest.mocked(Notifications.scheduleNotificationAsync).mockClear()
    const habits = Array.from({ length: 80 }, (_, i) => makeHabit({ id: `h${i}`, name: `H${i}`, reminder: "08:00" }))
    await startApp({ habits })
    await wait(500)
    expect(scheduled().length).toBeGreaterThan(0)
    expect(scheduled().length).toBeLessThanOrEqual(400)
  })
})

describe("Kenji, two weeks away without opening the app", () => {
  it("keeps getting reminders for the whole trip", async () => {
    jest.mocked(Notifications.scheduleNotificationAsync).mockClear()
    await startApp({ habits: [makeHabit({ id: "f", name: "Floss", reminder: "21:00" })] })
    await wait(500)
    const last = Math.max(...scheduled().map((d) => d.getTime()))
    expect(last - Date.now()).toBeGreaterThan(14 * 86_400_000)
  })
})

import * as Notifications from "expo-notifications"
import { back, button, goTab, logFor, makeHabit, openHabit, screen, startApp, tap, tapCount, type, wait } from "./harness"

/** Omar: busy parent, wants the fewest taps possible. */
describe("Omar (busy parent)", () => {
  const vitamins = makeHabit({ id: "v", name: "Vitamins" })

  it("completes a habit from Today in one tap", async () => {
    await startApp({ habits: [vitamins] })
    await tap(screen.getByRole("checkbox", { name: "Vitamins" }))
    expect(screen.getByText("1/1 done")).toBeTruthy()
    expect(tapCount()).toBe(1)
  })

  it("gets a reminder scheduled when he turns one on", async () => {
    await startApp()
    await tap(button("New habit"))
    await wait(300)
    await type("Floss", "Vitamins")
    await type("Floss one tooth", "Take vitamins")
    await tap(screen.getAllByRole("switch")[1])
    await tap(button("Save"))
    await wait(300)
    const triggers = jest.mocked(Notifications.scheduleNotificationAsync).mock.calls.map((c) => c[0].trigger as { date: Date })
    expect(triggers.length).toBeGreaterThan(0)
    expect(triggers.every((t) => t.date.getHours() === 8 && t.date.getMinutes() === 0)).toBe(true)
  })

  it("can mark a sick day without losing his streak", async () => {
    // Done 8 → 2 days ago, sick yesterday.
    await startApp({ habits: [vitamins], log: { v: logFor([8, 7, 6, 5, 4, 3, 2]) } })
    expect(screen.queryByText("7d")).toBeNull()
    await openHabit("Vitamins")
    await tap(button("Previous day"))
    await tap(button("Skip day"))
    await back()
    expect(screen.getByText("7d")).toBeTruthy()
  })

  it("archives an old habit: gone from Today, kept in Stats", async () => {
    await startApp({ habits: [vitamins] })
    await openHabit("Vitamins")
    await tap(button("Archive"))
    await back()
    expect(screen.queryByText("Vitamins")).toBeNull()
    await goTab("Stats")
    expect(screen.getByText("Archived")).toBeTruthy()
    expect(screen.getByText("Vitamins")).toBeTruthy()
  })

  it("is asked to confirm before deleting", async () => {
    await startApp({ habits: [vitamins] })
    await openHabit("Vitamins")
    await tap(button("Delete"))
    expect(screen.getByText("Delete Vitamins and its history?")).toBeTruthy()
  })
})

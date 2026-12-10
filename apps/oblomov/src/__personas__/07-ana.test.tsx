import { Share } from "react-native"
import { ago, button, goTab, history, makeHabit, openHabit, screen, startApp, state, tap } from "./harness"

/** Ana: loves data and wants it accurate. */
describe("Ana (data)", () => {
  const read = makeHabit({ id: "r", name: "Read" })
  const water = makeHabit({ id: "w", name: "Water", kind: "count", levels: [{ label: "", target: 8 }] })
  const seed = {
    habits: [read, water],
    log: { r: history(30, (d) => (d % 4 ? 1 : null)), w: history(30, (d) => (d % 3 ? 8 : 2)) },
  }

  it("gets an overview: best streak, 30-day rate and number of habits", async () => {
    await startApp(seed)
    await goTab("Stats")
    for (const label of ["Best streak", "Last 30 days", "Habits"]) expect(screen.getAllByText(label).length).toBeGreaterThan(0)
  })

  it("sees a chart of the last 14 days with done vs missed", async () => {
    await startApp(seed)
    await goTab("Stats")
    expect(screen.getByText("Last 14 days")).toBeTruthy()
    expect(screen.getByText("Done")).toBeTruthy()
    expect(screen.getByText("Missed")).toBeTruthy()
  })

  it("sees each habit's history grid and rate", async () => {
    await startApp(seed)
    await openHabit("Read")
    expect(screen.getByText("History")).toBeTruthy()
    expect(screen.getByText(/^\d+%$/)).toBeTruthy()
  })

  it("can log a day she forgot", async () => {
    await startApp(seed) // Read was not logged 4 days ago (d % 4 === 0)
    await openHabit("Read")
    for (let i = 0; i < 4; i++) await tap(button("Previous day"))
    await tap(screen.getByRole("checkbox", { name: "Read" }))
    expect(state().log.r[ago(4)]?.value).toBe(1)
  })

  it("can export her data", async () => {
    const share = jest.spyOn(Share, "share").mockResolvedValue({ action: "sharedAction", activityType: undefined })
    await startApp(seed)
    await goTab("Stats")
    await tap(button("Export CSV"))
    expect(share.mock.calls[0][0]).toEqual(expect.objectContaining({ message: expect.stringMatching(/^date,habit,value/) }))
  })
})

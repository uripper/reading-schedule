import { logFor, makeHabit, openHabit, screen, startApp } from "./harness"

/** Sam: gym three times a week. Today is Wed 18 Mar; the week started Mon 16 Mar. */
describe("Sam (3 times a week)", () => {
  const gym = makeHabit({ id: "g", name: "Gym", schedule: { type: "weekly", times: 3 }, startDate: "2026-03-02" })
  // Mon/Wed/Fri of the last two full weeks: 2, 4, 6 Mar and 9, 11, 13 Mar.
  const twoGoodWeeks = { g: logFor([16, 14, 12, 9, 7, 5]) }

  it("sees how many sessions he's done this week", async () => {
    await startApp({ habits: [gym] })
    expect(screen.getByText("0/3 this week")).toBeTruthy()
  })

  it("keeps a weekly streak despite rest days", async () => {
    await startApp({ habits: [gym], log: twoGoodWeeks })
    expect(screen.getByText("2w")).toBeTruthy()
  })

  it("isn't told he's missing days on rest days", async () => {
    await startApp({ habits: [gym], log: twoGoodWeeks })
    await openHabit("Gym")
    expect(screen.queryByText(/Missed 2 of the last 3/)).toBeNull()
  })

  it("sees 100% for the last 30 days when he's hit every weekly goal", async () => {
    await startApp({ habits: [gym], log: twoGoodWeeks })
    await openHabit("Gym")
    expect(screen.getByText("100%")).toBeTruthy()
  })
})

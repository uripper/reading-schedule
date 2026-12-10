import { button, logFor, makeHabit, openHabit, screen, startApp, tap, tapCount, wait } from "./harness"

/** Kenji: keeps missing days and needs help, not guilt. */
describe("Kenji (struggling)", () => {
  const floss = makeHabit({ id: "f", name: "Floss", levels: [{ label: "Floss all teeth", target: 1 }] })
  // Done 3 days ago, missed yesterday and the day before.
  const slipping = { habits: [floss], log: { f: logFor([5, 4, 3]) } }

  it("understands the warning on his Today card", async () => {
    await startApp(slipping)
    expect(screen.queryByLabelText(/missed|needs attention|check this habit/i)).toBeTruthy()
  })

  it("is asked what got in the way and offered fixes", async () => {
    await startApp(slipping)
    await openHabit("Floss")
    expect(screen.getByText("Missed 2 of the last 3. What got in the way?")).toBeTruthy()
    expect(button(/I forgot/)).toBeTruthy()
    expect(button(/Too hard/)).toBeTruthy()
    expect(button(/don’t want it/)).toBeTruthy()
  })

  it("gets from 'too hard' to editing the tiny version in one tap", async () => {
    await startApp(slipping)
    await openHabit("Floss")
    const before = tapCount()
    await tap(button(/Too hard/))
    await wait(300)
    expect(screen.getByText("Tiny version")).toBeTruthy()
    expect(tapCount() - before).toBe(1)
  })

  it("never sees words like 'fail'", async () => {
    await startApp(slipping)
    await openHabit("Floss")
    expect(screen.queryByText(/fail/i)).toBeNull()
  })

  it("sees the warning go away once he does it today", async () => {
    await startApp(slipping)
    await tap(screen.getByRole("checkbox", { name: "Floss" }))
    await openHabit("Floss")
    expect(screen.queryByText(/Missed 2 of the last 3/)).toBeNull()
  })
})

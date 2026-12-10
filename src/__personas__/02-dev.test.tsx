import { button, createHabit, history, makeHabit, screen, startApp, state, tap, tapCount, type, typeInto, wait } from "./harness"

/** Dev: does push-ups in sets through the day. */
describe("Dev (rep counter)", () => {
  const pushups = { name: "Push-ups", kind: "Count" as const, unit: "reps", target: 10 }
  const plus = () => screen.getByLabelText("Plus one")

  it("sees his target with its unit: 0/10 reps", async () => {
    await startApp()
    await createHabit(pushups)
    expect(screen.getByText(/^0\/10 reps/)).toBeTruthy()
  })

  it("adds one rep per tap", async () => {
    await startApp()
    await createHabit(pushups)
    for (let i = 0; i < 3; i++) await tap(plus())
    expect(screen.getByText(/^3\/10/)).toBeTruthy()
  })

  it("fixes a mis-tap with minus", async () => {
    await startApp()
    await createHabit(pushups)
    await tap(plus())
    await tap(plus())
    await tap(screen.getByLabelText("Minus one"))
    expect(screen.getByText(/^1\/10/)).toBeTruthy()
  })

  it("logs a whole set of 15 reps in 3 taps or fewer", async () => {
    await startApp()
    await createHabit(pushups)
    const before = tapCount()
    await tap(screen.getByLabelText("Enter reps"))
    await type("0", "15")
    await tap(button("Add"))
    expect(screen.getByText(/^15\//)).toBeTruthy()
    expect(tapCount() - before).toBeLessThanOrEqual(3)
  })

  it("sees when he's reached a stretch", async () => {
    await startApp({
      habits: [makeHabit({ id: "p", name: "Push-ups", kind: "count", unit: "reps", levels: [{ label: "", target: 10 }, { label: "", target: 20 }] })],
      log: { p: { "2026-03-18": { value: 20 } } },
    })
    expect(screen.getByText("Stretch 1")).toBeTruthy()
  })

  it("sees his streak of days he hit the target", async () => {
    await startApp({
      habits: [makeHabit({ id: "p", name: "Push-ups", kind: "count", levels: [{ label: "", target: 10 }] })],
      log: { p: history(30, (d) => (d <= 5 ? 12 : d === 6 ? 3 : 10)) },
    })
    expect(screen.getByText("5d")).toBeTruthy()
  })

  /** Tiny version is a check; the last stretch is counted reps. */
  const mixed = makeHabit({
    id: "m",
    name: "Push-ups",
    kind: "count",
    unit: "reps",
    levels: [
      { label: "Get on the floor", target: 1, check: true },
      { label: "Do one", target: 1, check: true },
      { label: "", target: 10 },
    ],
  })
  const checked = (name: string) => screen.getByRole("togglebutton", { name }).props.accessibilityState.checked

  it("makes a check habit whose last stretch is a count", async () => {
    await startApp()
    await tap(button("New habit"))
    await wait(300)
    await type("Floss", "Push-ups")
    await type("Floss one tooth", "Get on the floor")
    await tap(button("Add stretch"))
    await tap(screen.getAllByRole("togglebutton", { name: "Count" }).at(-1)!)
    await typeInto(screen.getByLabelText("Stretch 1"), "10")
    await tap(button("Save"))
    await wait(300)
    const h = state().habits[0]
    expect(h.kind).toBe("count")
    expect(h.levels.map((l) => [!!l.check, l.target])).toEqual([
      [true, 1],
      [false, 10],
    ])
  })

  it("ticks the tiny version, then counts reps toward the stretch", async () => {
    await startApp({ habits: [mixed] })
    await tap(screen.getByRole("checkbox", { name: "Push-ups" }))
    expect(screen.getByText(/^0\/10 reps/)).toBeTruthy()
    for (let i = 0; i < 10; i++) await tap(screen.getByLabelText("Plus one"))
    expect(state().log.m["2026-03-18"]).toEqual({ value: 10, level: 0 })
  })

  it("sees every level up to the one reached filled in", async () => {
    await startApp({ habits: [mixed], log: { m: { "2026-03-18": { value: 0, level: 1 } } } })
    expect([checked("Get on the floor"), checked("Do one"), checked("10 reps")]).toEqual([true, true, false])
  })

  it("reaching the counted stretch fills in the ticked levels before it", async () => {
    await startApp({ habits: [mixed], log: { m: { "2026-03-18": { value: 10, level: 0 } } } })
    expect([checked("Get on the floor"), checked("Do one"), checked("10 reps")]).toEqual([true, true, true])
  })
})

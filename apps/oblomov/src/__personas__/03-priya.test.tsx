import { button, createHabit, makeHabit, passMinutes, screen, startApp, state, tap, type, wait } from "./harness"

/** Priya: meditates with a timer. */
describe("Priya (timer)", () => {
  const meditate = { name: "Meditate", kind: "Timer" as const, target: 10 }

  it("sees a stop button once the timer is running", async () => {
    await startApp()
    await createHabit(meditate)
    await tap(screen.getByLabelText("Start timer"))
    expect(screen.getByLabelText("Stop timer")).toBeTruthy()
  })

  it("gets her minutes logged and the habit done after 10 minutes", async () => {
    await startApp()
    await createHabit(meditate)
    await tap(screen.getByLabelText("Start timer"))
    passMinutes(10)
    await tap(screen.getByLabelText("Stop timer"))
    expect(screen.getByText(/^10:00 \/ 10 min/)).toBeTruthy()
    expect(screen.getByText("1/1 done")).toBeTruthy()
  })

  it("sees the seconds ticking while it runs", async () => {
    await startApp()
    await createHabit(meditate)
    await tap(screen.getByLabelText("Start timer"))
    passMinutes(0.5)
    await wait(1100)
    expect(screen.getByText(/^0:3\d \/ 10 min/)).toBeTruthy()
  })

  it("finds the timer still running after closing and reopening the app", async () => {
    await startApp({ habits: [makeHabit({ id: "m", name: "Meditate", kind: "timer", levels: [{ label: "", target: 10 }] })] })
    await tap(screen.getByLabelText("Start timer"))
    const saved = state()
    await startApp({ habits: saved.habits, log: saved.log, timers: saved.timers })
    expect(screen.getByLabelText("Stop timer")).toBeTruthy()
  })

  it("can add minutes she meditated without starting the timer", async () => {
    await startApp({ habits: [makeHabit({ id: "m", name: "Meditate", kind: "timer", levels: [{ label: "", target: 10 }] })] })
    await tap(screen.getByLabelText("Enter minutes"))
    await type("0", "10")
    await tap(button("Add"))
    expect(screen.getByText("1/1 done")).toBeTruthy()
  })
})

import { makeHabit, screen, startApp, styleOf, tap } from "./harness"

/** Tom: cutting down to 2 coffees a day. */
describe("Tom (daily limit)", () => {
  const coffee = makeHabit({ id: "c", name: "Coffee", kind: "limit", unit: "cups", levels: [{ label: "", target: 2 }] })
  const plus = () => screen.getByLabelText("Plus one")

  it("sees the limit clearly: 0/2 cups max", async () => {
    await startApp({ habits: [coffee] })
    expect(screen.getByText(/^0\/2 cups max/)).toBeTruthy()
  })

  it("doesn't see 0 coffees shown as a crossed-off task", async () => {
    await startApp({ habits: [coffee] })
    expect(styleOf(screen.getByText("Coffee"), "textDecorationLine")).not.toBe("line-through")
  })

  it("gets a clear warning when he goes over", async () => {
    await startApp({ habits: [coffee] })
    for (let i = 0; i < 3; i++) await tap(plus())
    expect(styleOf(screen.getByText(/^3\/2/), "color")).toBe("#EF4444")
  })

  it("sees going over count against today's progress", async () => {
    await startApp({ habits: [coffee] })
    for (let i = 0; i < 3; i++) await tap(plus())
    expect(screen.getByText("0/1 done")).toBeTruthy()
  })

  it("sees a streak of days he stayed under", async () => {
    await startApp({ habits: [coffee], log: { c: { "2026-03-10": { value: 4 } } } })
    expect(screen.getByText("7d")).toBeTruthy()
  })
})

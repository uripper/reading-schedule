import type { Chain } from "@/domain/types"
import { button, goTab, makeHabit, openHabit, screen, startApp, styleOf, tap, tapCount, type, wait } from "./harness"

/** Lena: builds routines by chaining habits onto what she already does. */
describe("Lena (chains)", () => {
  const stretch = makeHabit({ id: "s", name: "Stretch" })
  const journal = makeHabit({ id: "j", name: "Journal" })
  const morning: Chain = {
    id: "am",
    name: "Morning",
    steps: [
      { id: "1", type: "note", text: "Make coffee" },
      { id: "2", type: "habit", habitId: "s" },
      { id: "3", type: "habit", habitId: "j" },
    ],
  }

  it("builds a chain with a plain step and a habit in 10 taps or fewer", async () => {
    await startApp({ habits: [stretch] })
    await goTab("Chains")
    const start = tapCount()
    await tap(button("New chain"))
    await wait(300)
    await type("Morning", "Morning")
    await type("Make coffee", "Make coffee")
    await tap(button("Add"))
    await tap(screen.getByRole("combobox"))
    await tap(screen.getByRole("menuitem", { name: "Stretch" }))
    expect(screen.getByText("Make coffee")).toBeTruthy()
    expect(screen.getAllByText("Stretch").length).toBeGreaterThan(0)
    expect(tapCount() - start).toBeLessThanOrEqual(10)
  })

  it("sees the chain's steps in order on Today", async () => {
    await startApp({ habits: [stretch, journal], chains: [morning] })
    const order = screen.getAllByText(/^(Make coffee|Stretch|Journal)$/).map((n) => n.props.children)
    expect(order).toEqual(["Make coffee", "Stretch", "Journal"])
  })

  it("sees each habit's anchor come from the step before it", async () => {
    await startApp({ habits: [stretch, journal], chains: [morning] })
    expect(screen.getByText("After: Make coffee")).toBeTruthy()
    expect(screen.getByText("After: Stretch")).toBeTruthy()
  })

  it("sees which habit is next after finishing one", async () => {
    await startApp({ habits: [stretch, journal], chains: [morning], log: { s: { "2026-03-18": { value: 1 } } } })
    expect(styleOf(screen.getByText("Journal"), "borderWidth")).toBe(3)
  })

  it("is told in the habit form that the chain sets the anchor", async () => {
    await startApp({ habits: [stretch, journal], chains: [morning] })
    await openHabit("Journal")
    await tap(button("Edit"))
    await wait(300)
    expect(screen.getByText("The step before this habit in its chain.")).toBeTruthy()
  })

  it("can tick off the plain (non-habit) steps as she goes", async () => {
    await startApp({ habits: [stretch, journal], chains: [morning] })
    await tap(screen.getByRole("checkbox", { name: "Make coffee" }))
    expect(screen.getByRole("checkbox", { name: "Make coffee" }).props.accessibilityState.checked).toBe(true)
  })
})

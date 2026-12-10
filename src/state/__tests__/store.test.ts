import { makeHabit } from "@/domain/__tests__/fixtures"
import { initialState, useStore } from "../store"

jest.mock("@react-native-async-storage/async-storage", () =>
  jest.requireActual("@react-native-async-storage/async-storage/jest/async-storage-mock"),
)

const s = () => useStore.getState()

beforeEach(() => useStore.setState(initialState))

describe("store", () => {
  it("upserts habits", () => {
    s().saveHabit(makeHabit())
    s().saveHabit(makeHabit({ name: "Floss more" }))
    expect(s().habits.map((h) => h.name)).toEqual(["Floss more"])
  })

  it("deleting a habit removes its log and chain steps", () => {
    s().saveHabit(makeHabit())
    s().check("h1", "2026-03-01", 0)
    s().saveChain({ id: "c", name: "AM", steps: [{ id: "s", type: "habit", habitId: "h1" }] })
    s().deleteHabit("h1")
    expect(s().log.h1).toBeUndefined()
    expect(s().chains[0].steps).toEqual([])
  })

  it("timer start/stop logs elapsed minutes", () => {
    const start = new Date(2026, 2, 1, 7, 0).getTime()
    s().toggleTimer("h1", "2026-03-01", start)
    expect(s().timers.h1).toBe(start)
    s().toggleTimer("h1", "2026-03-01", start + 180_000)
    expect(s().timers.h1).toBeUndefined()
    expect(s().log.h1["2026-03-01"].value).toBe(3)
  })

  it("skip marks a day off and unskip clears it", () => {
    s().skip("h1", "2026-03-01", true)
    expect(s().log.h1["2026-03-01"].skipped).toBe(true)
    s().skip("h1", "2026-03-01", false)
    expect(s().log.h1["2026-03-01"]).toBeUndefined()
  })

  it("tickStep ticks off a chain step for a day", () => {
    s().tickStep("2026-03-01", "step")
    expect(s().doneSteps["2026-03-01"]).toEqual(["step"])
  })

  it("linkBehavior records which habit a planned behavior became", () => {
    s().saveAspiration({ id: "a", text: "Sleep", behaviors: [{ id: "b", text: "x", impact: null, ease: null }] })
    s().linkBehavior("a", "b", "h1")
    expect(s().aspirations[0].behaviors[0].habitId).toBe("h1")
  })

  it("rehearse counts practice runs", () => {
    s().saveHabit(makeHabit())
    s().rehearse("h1")
    expect(s().habits[0].rehearsals).toBe(1)
  })

  it("sets a day's total", () => {
    s().add("h1", "2026-03-01", 150)
    s().setValue("h1", "2026-03-01", 15)
    expect(s().log.h1["2026-03-01"].value).toBe(15)
  })

  it("moves a habit to the top", () => {
    s().saveHabit(makeHabit({ id: "a" }))
    s().saveHabit(makeHabit({ id: "b" }))
    s().moveToTop("b")
    expect(s().habits.map((h) => h.id)).toEqual(["b", "a"])
  })

  it("logging before the start date moves the start back", () => {
    s().saveHabit(makeHabit({ startDate: "2026-03-18" }))
    s().check("h1", "2026-03-15", 0)
    expect(s().habits[0].startDate).toBe("2026-03-15")
  })

  it("restores a backup in place of everything", () => {
    s().saveHabit(makeHabit({ id: "old" }))
    s().restore({ habits: [makeHabit({ id: "new" })], log: {}, chains: [], aspirations: [], doneSteps: {} })
    expect(s().habits.map((h) => h.id)).toEqual(["new"])
  })

  it("files a habit under a plan", () => {
    s().saveHabit(makeHabit())
    s().saveAspiration({ id: "a", text: "Health", behaviors: [] })
    s().setPlan("h1", "a")
    expect(s().aspirations[0].behaviors[0].habitId).toBe("h1")
  })

  it("remembers folded groups", () => {
    s().collapse("a", true)
    s().collapse("a", true)
    expect(s().collapsed).toEqual(["a"])
    s().collapse("a", false)
    expect(s().collapsed).toEqual([])
  })

  it("discards a timer without logging", () => {
    s().toggleTimer("h1", "2026-03-01", new Date(2026, 2, 1, 7).getTime())
    s().discardTimer("h1")
    expect(s().timers.h1).toBeUndefined()
    expect(s().log.h1).toBeUndefined()
  })
})

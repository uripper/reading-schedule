import { byPlan, planOf, setPlan } from "../plans"
import { dayProgress } from "../stats"
import type { Aspiration } from "../types"
import { makeHabit } from "./fixtures"

const a = (id: string, habitIds: string[] = []): Aspiration => ({
  id,
  text: id,
  behaviors: habitIds.map((h) => ({ id: `b${h}`, text: h, impact: "high", ease: "easy", habitId: h })),
})

describe("plans", () => {
  it("finds a habit's plan", () => {
    expect(planOf("h2", [a("one", ["h1"]), a("two", ["h2"])])?.id).toBe("two")
    expect(planOf("h3", [a("one", ["h1"])])).toBeUndefined()
  })

  it("groups habits by plan, in plan order, then the rest", () => {
    const [h1, h2, h3] = ["h1", "h2", "h3"].map((id) => makeHabit({ id }))
    const groups = byPlan([h1, h2, h3], [a("one", ["h2"]), a("two", ["h1"])])
    expect(groups.map((g) => [g.plan?.id ?? null, g.habits.map((h) => h.id)])).toEqual([
      ["one", ["h2"]],
      ["two", ["h1"]],
      [null, ["h3"]],
    ])
  })

  it("leaves out empty groups", () => {
    expect(byPlan([makeHabit({ id: "h1" })], [a("one")]).map((g) => g.plan)).toEqual([null])
  })

  it("links a habit to a plan as an unrated behavior", () => {
    const next = setPlan([a("one")], makeHabit({ id: "h1", name: "Stretch" }), "one", "new")
    expect(next[0].behaviors).toEqual([{ id: "new", text: "Stretch", impact: null, ease: null, habitId: "h1" }])
  })

  it("moving a habit unlinks it from its old plan but keeps the behavior", () => {
    const next = setPlan([a("one", ["h1"]), a("two")], makeHabit({ id: "h1" }), "two", "new")
    expect(next[0].behaviors[0].habitId).toBeUndefined()
    expect(next[0].behaviors).toHaveLength(1)
    expect(planOf("h1", next)?.id).toBe("two")
  })

  it("keeps an existing link instead of adding a duplicate", () => {
    const before = [a("one", ["h1"])]
    expect(setPlan(before, makeHabit({ id: "h1" }), "one", "new")).toEqual(before)
  })

  it("null removes the habit from every plan", () => {
    expect(planOf("h1", setPlan([a("one", ["h1"])], makeHabit({ id: "h1" }), null, "new"))).toBeUndefined()
  })
})

describe("dayProgress", () => {
  it("counts due and done habits for a day", () => {
    const habits = [makeHabit({ id: "a" }), makeHabit({ id: "b" }), makeHabit({ id: "c", archived: true })]
    expect(dayProgress(habits, { a: { "2026-03-18": { value: 1 } } }, "2026-03-18")).toEqual({ done: 1, due: 2 })
  })
})

import { performance as realClock } from "perf_hooks"
import type { Aspiration, Chain, Habit } from "@/domain/types"
import { back, button, goTab, makeHabit, openHabit, screen, startApp, state, tap, wait } from "./harness"

/**
 * Round 3: every persona now has 56 habits due today, filed under four plans, one morning chain and a few
 * with no plan. A phone screen shows about 6 habit cards, so "cards above it" ÷ 6 ≈ screens of scrolling.
 */

const PLANS = { health: "Health", sleep: "Sleep better", work: "Work", home: "Home" } as const
const SIZES = { health: 12, sleep: 10, work: 12, home: 10 }

const habits: Habit[] = []
const aspirations: Aspiration[] = []
for (const [key, title] of Object.entries(PLANS)) {
  const n = SIZES[key as keyof typeof SIZES]
  const mine = Array.from({ length: n }, (_, i) => makeHabit({ id: `${key}${i + 1}`, name: `${title} ${i + 1}` }))
  habits.push(...mine)
  aspirations.push({
    id: key,
    text: title,
    behaviors: mine.map((h) => ({ id: `b-${h.id}`, text: h.name, impact: "high", ease: "easy", habitId: h.id })),
  })
}
// Named habits the personas look for.
habits[4] = { ...habits[4], name: "Vitamins" } // Health 5
habits[14] = { ...habits[14], name: "Meditate", kind: "timer", levels: [{ label: "", target: 10 }] } // Sleep better 3
const morning = Array.from({ length: 6 }, (_, i) => makeHabit({ id: `am${i + 1}`, name: `Morning ${i + 1}` }))
const loose = Array.from({ length: 6 }, (_, i) => makeHabit({ id: `x${i + 1}`, name: `Loose ${i + 1}` }))
habits.push(...morning, ...loose)
const chains: Chain[] = [{ id: "am", name: "Morning", steps: morning.map((h) => ({ id: `s-${h.id}`, type: "habit", habitId: h.id })) }]
const seed = { habits, aspirations, chains }

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
const nameRe = new RegExp(`^(${habits.map((h) => escape(h.name)).join("|")})$`)
/** Habit cards on Today, top to bottom. */
const order = () => screen.queryAllByText(nameRe).map((n) => n.props.children as string)
const above = (name: string) => order().indexOf(name)
const doneAll = (ids: string[]) => Object.fromEntries(ids.map((id) => [id, { "2026-03-18": { value: 10, level: 0 } }]))

describe("Maya, 56 habits", () => {
  it("sees her habits under their plans", async () => {
    await startApp(seed)
    for (const title of Object.values(PLANS)) expect(screen.queryByText(title)).toBeTruthy()
    const titles = order()
    expect(titles.indexOf("Vitamins")).toBeLessThan(titles.indexOf("Sleep better 1"))
  })
})

describe("Dev, 56 habits", () => {
  it("sees how many are left in each group", async () => {
    await startApp({ ...seed, log: doneAll(["health1", "health2"]) })
    expect(screen.queryByText("2/12")).toBeTruthy()
  })
})

describe("Priya, 56 habits", () => {
  it("finds her running timer at the top", async () => {
    await startApp({ ...seed, timers: { sleep3: Date.now() - 5 * 60_000 } })
    // A bar at the top with its time and Stop; the card itself stays in its plan.
    expect(screen.getByLabelText("Stop Meditate")).toBeTruthy()
    expect(screen.getByText(/^Meditate · \d+:\d\d$/)).toBeTruthy()
  })
})

describe("Tom, 56 habits", () => {
  it("folds away a plan, and it stays folded when he comes back", async () => {
    await startApp(seed)
    await tap(screen.getByLabelText("Collapse Work"))
    expect(order().filter((n) => n.startsWith("Work "))).toEqual([])
    await startApp({ ...seed, collapsed: state().collapsed })
    expect(order().filter((n) => n.startsWith("Work "))).toEqual([])
  })
})

describe("Lena, 56 habits", () => {
  it("still sees her morning chain first, in order", async () => {
    await startApp(seed)
    expect(order().slice(0, 6)).toEqual(morning.map((h) => h.name))
  })
})

describe("Sam, 56 habits", () => {
  it("doesn't have to scroll past a finished plan", async () => {
    await startApp({ ...seed, log: doneAll(habits.filter((h) => h.id.startsWith("home")).map((h) => h.id)) })
    expect(order().filter((n) => n.startsWith("Home "))).toEqual([])
    expect(screen.queryByText("10/10")).toBeTruthy()
  })
})

describe("Ana, 56 habits", () => {
  it("gets an instant response", async () => {
    const t0 = realClock.now()
    await startApp(seed)
    const open = realClock.now() - t0
    const t1 = realClock.now()
    await tap(screen.getByRole("checkbox", { name: "Loose 1" }))
    const tapMs = realClock.now() - t1
    process.stdout.write(`[56 habits] open Today: ${Math.round(open)}ms, one tap: ${Math.round(tapMs)}ms\n`)
    expect(tapMs).toBeLessThan(300)
  })
})

describe("Kenji, 56 habits", () => {
  it("finds the one habit he hasn't done within the first screen", async () => {
    const all = habits.map((h) => h.id).filter((id) => id !== "work12")
    await startApp({ ...seed, log: doneAll(all) })
    expect(above("Work 12")).toBeGreaterThanOrEqual(0)
    expect(above("Work 12")).toBeLessThan(6)
  })
})

describe("Zoe, 56 habits", () => {
  it("files a habit with no plan under an existing one", async () => {
    await startApp(seed)
    await openHabit("Loose 1")
    await tap(button("Edit"))
    await wait(300)
    await tap(screen.getByLabelText("Plan"))
    await tap(screen.getAllByText("Health").at(-1)!)
    await tap(button("Save"))
    await wait(300)
    await back()
    const titles = order()
    expect(titles.indexOf("Loose 1")).toBeLessThan(titles.indexOf("Sleep better 1"))
    expect(state().aspirations[0].behaviors.some((b) => b.habitId === "x1")).toBe(true)
  })
})

describe("Omar, 56 habits", () => {
  it("sees habits with no plan together, labelled, at the end", async () => {
    await startApp(seed)
    expect(screen.queryByText("No plan")).toBeTruthy()
    expect(order().slice(-6)).toEqual(loose.map((h) => h.name))
  })
})

describe("Zoe, from the Plan tab", () => {
  it("adds a habit she already has to a goal", async () => {
    await startApp(seed)
    await goTab("Plan")
    await tap(screen.getByLabelText("Add a habit to Home"))
    await tap(screen.getAllByText("Loose 2").at(-1)!)
    expect(state().aspirations.find((a) => a.id === "home")!.behaviors.some((b) => b.habitId === "x2")).toBe(true)
  })
})

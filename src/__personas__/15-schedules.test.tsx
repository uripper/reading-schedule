import { button, createHabit, goTab, logFor, makeHabit, openHabit, screen, startApp, state, tap, toggle, type, typeInto, wait } from "./harness"

/** Round 6: choosing which days a habit shows. Today is Wednesday 18 March 2026. */

async function newHabit(name: string) {
  await startApp()
  await tap(button("New habit"))
  await wait(300)
  await type("Floss", name)
  await type("Floss one tooth", "Start")
}
async function save() {
  await tap(button("Save"))
  await wait(300)
}
const schedule = () => state().habits[0].schedule
/** Leave only these weekdays picked (the form starts with Monday to Friday). */
async function pickDays(...names: string[]) {
  for (const d of ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"]) if (!names.includes(d)) await tap(toggle(d))
  for (const d of names) if (d === "Saturday" || d === "Sunday") await tap(toggle(d))
}

describe("Maya (not techy)", () => {
  it("can tell which choice lets her pick days, and reads back what she picked", async () => {
    await newHabit("Water plants")
    await tap(toggle("Days of the week"))
    await pickDays("Monday", "Thursday")
    expect(screen.getByText(/Next: Thu 19 Mar/)).toBeTruthy()
    await save()
    expect(schedule()).toEqual({ type: "weekdays", days: [1, 4] })
    await tap(button("Expand Not today"))
    await openHabit("Water plants")
    expect(screen.getByText("Mon, Thu")).toBeTruthy()
  })

  it("is told that times a week means any day", async () => {
    await newHabit("Run")
    await tap(toggle("Times a week"))
    expect(screen.getByText("Any day. Shows every day of the week.")).toBeTruthy()
  })
})

describe("Dev (Sunday meal prep, set up on a Wednesday)", () => {
  it("doesn't think the habit vanished after saving", async () => {
    await newHabit("Meal prep")
    await tap(toggle("Days of the week"))
    await pickDays("Sunday")
    await save()
    expect(screen.getByText("Nothing today")).toBeTruthy()
    await tap(button("Expand Not today"))
    expect(screen.getByText("Meal prep")).toBeTruthy()
    expect(screen.getByText("Next: Sun 22 Mar")).toBeTruthy()
  })
})

describe("Priya (unpicks every day)", () => {
  it.each([
    ["Days of the week", async () => pickDays()],
    ["Monthly", async () => tap(toggle("18"))],
  ])("can't save a habit that never shows: %s", async (choice, unpick) => {
    await newHabit("Meditate")
    await tap(toggle(choice))
    await unpick()
    expect(screen.getByText("Pick a day to save.")).toBeTruthy()
    expect(button("Save")).toBeDisabled()
  })
})

describe("Tom (rent on the 1st of the month)", () => {
  it("picks a date and sees when it's next due", async () => {
    await newHabit("Pay rent")
    await tap(toggle("Monthly"))
    await tap(toggle("1"))
    await tap(toggle("18"))
    expect(screen.getByText(/Next: Wed 1 Apr/)).toBeTruthy()
    await save()
    expect(schedule()).toEqual({ type: "dates", days: [1] })
  })

  it("picks the 31st and is told what short months do", async () => {
    await newHabit("Close the books")
    await tap(toggle("Monthly"))
    await tap(toggle("31"))
    expect(screen.getByText(/shorter months.*last day/)).toBeTruthy()
  })
})

describe("Lena (deep clean on the first Saturday)", () => {
  it("picks a week and weekday", async () => {
    await newHabit("Deep clean")
    await tap(toggle("Monthly"))
    await tap(toggle("On a weekday"))
    await tap(toggle("First"))
    await tap(toggle("Saturday"))
    expect(screen.getByText(/Next: Sat 4 Apr/)).toBeTruthy()
    await save()
    expect(schedule()).toEqual({ type: "nth", week: 1, day: 6 })
  })
})

describe("Sam (types numbers)", () => {
  it("clears the box and types 4 times a week", async () => {
    await newHabit("Gym")
    await tap(toggle("Times a week"))
    await typeInto(screen.getByLabelText("Times a week"), "")
    expect(screen.getByLabelText("Times a week").props.value).toBe("")
    await typeInto(screen.getByLabelText("Times a week"), "4")
    await save()
    expect(schedule()).toEqual({ type: "weekly", times: 4 })
  })

  it("leaves the box empty and keeps the last number", async () => {
    await newHabit("Gym")
    await tap(toggle("Times a week"))
    await typeInto(screen.getByLabelText("Times a week"), "")
    await save()
    expect(schedule()).toEqual({ type: "weekly", times: 3 })
  })
})

describe("Ana (a year of monthly check-ups)", () => {
  // 10 Jan, 10 Feb, 10 Mar
  const check = makeHabit({ id: "c", name: "Budget", schedule: { type: "dates", days: [10] }, startDate: "2026-01-01" })
  const log = { c: logFor([67, 36, 8]) }

  it("sees a streak in months and a rate that covers more than one", async () => {
    await startApp({ habits: [check], log }, "/habit/c")
    expect(screen.getByText("Streak (months)")).toBeTruthy()
    expect(screen.getAllByText("3")).toHaveLength(2)
    expect(screen.getByText("Last 12 months")).toBeTruthy()
    expect(screen.getByText("100%")).toBeTruthy()
    expect(screen.getByText("Monthly on the 10th")).toBeTruthy()
  })

  it("sees months in Stats too", async () => {
    await startApp({ habits: [check], log })
    await goTab("Stats")
    expect(screen.getByText("3mo")).toBeTruthy()
  })
})

describe("Kenji (call grandma once a month, any day)", () => {
  const call = makeHabit({ id: "k", name: "Call grandma", schedule: { type: "monthly", times: 1 }, startDate: "2026-01-01" })

  it("sets it up", async () => {
    await newHabit("Call grandma")
    await tap(toggle("Monthly"))
    await tap(toggle("Any day"))
    await save()
    expect(schedule()).toEqual({ type: "monthly", times: 1 })
    expect(screen.getByText("0/1 this month")).toBeTruthy()
  })

  it("isn't warned while there's still time", async () => {
    await startApp({ habits: [call] })
    expect(screen.queryByText(/Missed/)).toBeNull()
  })

  it("doesn't see it for the rest of the month once done", async () => {
    await startApp({ habits: [call, makeHabit({ id: "f", name: "Floss" })], log: { k: logFor([5]) } })
    expect(screen.queryByText("Call grandma")).toBeNull()
    await tap(button("Expand Not today"))
    expect(screen.getByText("Next: Wed 1 Apr")).toBeTruthy()
  })

  it("still sees it right after ticking it, to undo a mis-tap", async () => {
    await startApp({ habits: [call] })
    await tap(screen.getByRole("checkbox", { name: "Call grandma" }))
    expect(screen.getByRole("checkbox", { name: "Call grandma" })).toBeTruthy()
  })
})

describe("Zoe (bins every second Thursday)", () => {
  it("picks which day the two weeks count from", async () => {
    await newHabit("Bins out")
    await tap(toggle("Every few days"))
    await typeInto(screen.getByLabelText("Every how many days"), "14")
    await tap(button("Later start"))
    expect(screen.getByText(/Thu 19 Mar/)).toBeTruthy()
    await save()
    expect(schedule()).toEqual({ type: "interval", every: 14, from: "2026-03-19" })
  })
})

describe("Omar (changes his mind, uses a screen reader)", () => {
  it("keeps his days when he looks at another choice and comes back", async () => {
    await newHabit("Football with kids")
    await tap(toggle("Days of the week"))
    await pickDays("Saturday")
    await tap(toggle("Daily"))
    await tap(toggle("Days of the week"))
    await save()
    expect(schedule()).toEqual({ type: "weekdays", days: [6] })
  })

  it("moves an existing habit from daily to monthly without losing its history", async () => {
    const floss = makeHabit({ id: "f", name: "Floss" })
    await startApp({ habits: [floss], log: { f: logFor([1, 2, 3]) } }, "/habit/edit?id=f")
    await tap(toggle("Monthly"))
    await save()
    expect(state().log.f).toEqual(logFor([1, 2, 3]))
    expect(state().habits[0].past?.[0].schedule).toEqual({ type: "daily" })
  })

  it("sees his daily habits exactly as before", async () => {
    await startApp()
    await createHabit({ name: "Vitamins", tiny: "Take one" })
    expect(screen.getByText("Vitamins")).toBeTruthy()
    expect(screen.queryByText("Not today")).toBeNull()
  })
})

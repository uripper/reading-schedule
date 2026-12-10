import { fromBackup, toBackup } from "../backup"
import { setValue } from "../log"
import { reminderDays, reminderSlots } from "../reminders"
import { extendStart } from "../schedule"
import { makeHabit } from "./fixtures"

describe("setValue", () => {
  it("replaces the day's total", () => {
    const log = setValue({ h: { "2026-03-18": { value: 150 } } }, "h", "2026-03-18", 15)
    expect(log.h["2026-03-18"]).toEqual({ value: 15 })
  })

  it("never goes below 0", () => {
    expect(setValue({}, "h", "2026-03-18", -3).h["2026-03-18"]).toEqual({ value: 0 })
  })
})

describe("extendStart", () => {
  it("moves the start back to a logged day", () => {
    expect(extendStart(makeHabit({ startDate: "2026-03-18" }), "2026-03-17").startDate).toBe("2026-03-17")
  })

  it("leaves later days alone", () => {
    expect(extendStart(makeHabit({ startDate: "2026-03-10" }), "2026-03-17").startDate).toBe("2026-03-10")
  })

  it("keeps an every-N-days schedule on the same days", () => {
    const h = makeHabit({ startDate: "2026-03-18", schedule: { type: "interval", every: 3 } })
    expect(extendStart(h, "2026-03-16").startDate).toBe("2026-03-15")
  })
})

describe("reminderDays", () => {
  const at = (day: string, time: string) => new Date(`${day}T${time}:00`)
  const habit = makeHabit({ startDate: "2026-03-01", reminder: "20:00" })

  it("lists the coming due days that aren't done", () => {
    const days = reminderDays(habit, { "2026-03-19": { value: 1 } }, at("2026-03-18", "09:00"), 3)
    expect(days).toEqual(["2026-03-18", "2026-03-20"])
  })

  it("skips today once it's done or the time has passed", () => {
    expect(reminderDays(habit, { "2026-03-18": { value: 1 } }, at("2026-03-18", "09:00"), 1)).toEqual([])
    expect(reminderDays(habit, {}, at("2026-03-18", "21:00"), 1)).toEqual([])
  })

  it("follows every-N-days schedules", () => {
    const h = { ...habit, schedule: { type: "interval" as const, every: 2 } }
    expect(reminderDays(h, {}, at("2026-03-18", "09:00"), 4)).toEqual(["2026-03-19", "2026-03-21"])
  })

  it("is empty without a reminder", () => {
    expect(reminderDays({ ...habit, reminder: null }, {}, at("2026-03-18", "09:00"))).toEqual([])
  })
})

describe("backup", () => {
  const data = {
    habits: [makeHabit()],
    log: { h1: { "2026-03-18": { value: 1 } } },
    chains: [],
    aspirations: [],
    doneSteps: {},
  }

  it("round-trips", () => {
    expect(fromBackup(toBackup(data))).toEqual(data)
  })

  it("rejects other files", () => {
    expect(() => fromBackup("date,habit\n")).toThrow("Not a habit backup")
    expect(() => fromBackup('{"a":1}')).toThrow("Not a habit backup")
  })
})

describe("reminderSlots", () => {
  const at = (day: string, time: string) => new Date(`${day}T${time}:00`)
  const h = (id: string, reminder: string) => makeHabit({ id, name: id, startDate: "2026-03-01", reminder })

  it("sends one reminder per day and time, naming every habit due then", () => {
    const slots = reminderSlots([h("Floss", "21:00"), h("Read", "21:00"), h("Water", "08:00")], {}, at("2026-03-18", "09:00"), 2)
    expect(slots).toEqual([
      { day: "2026-03-18", time: "21:00", habitIds: ["Floss", "Read"] },
      { day: "2026-03-19", time: "08:00", habitIds: ["Water"] },
      { day: "2026-03-19", time: "21:00", habitIds: ["Floss", "Read"] },
    ])
  })

  it("covers four weeks by default and never exceeds the cap", () => {
    expect(reminderSlots([h("Floss", "21:00")], {}, at("2026-03-18", "09:00"))).toHaveLength(28)
    const many = Array.from({ length: 30 }, (_, i) => h(`h${i}`, `${String(i % 24).padStart(2, "0")}:00`))
    expect(reminderSlots(many, {}, at("2026-03-18", "00:30"), 28, 400)).toHaveLength(400)
  })
})

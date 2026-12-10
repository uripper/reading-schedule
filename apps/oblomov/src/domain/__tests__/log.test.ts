import { addValue, setCheck, setSkip, setValue, stopTimer, timerDay, toggleStep } from "../log"

describe("log updates", () => {
  it("setCheck marks done with a level and clears with null", () => {
    let log = setCheck({}, "h", "2026-03-01", 1)
    expect(log.h["2026-03-01"]).toEqual({ value: 1, level: 1 })
    log = setCheck(log, "h", "2026-03-01", null)
    expect(log.h["2026-03-01"]).toBeUndefined()
  })

  it("setCheck on a mixed habit keeps the day's amount", () => {
    let log = addValue({}, "h", "2026-03-01", 3)
    log = setCheck(log, "h", "2026-03-01", 1, true)
    expect(log.h["2026-03-01"]).toEqual({ value: 3, level: 1 })
    log = setCheck(log, "h", "2026-03-01", null, true)
    expect(log.h["2026-03-01"]).toEqual({ value: 3 })
    log = setCheck(setValue(log, "h", "2026-03-01", 0), "h", "2026-03-01", null, true)
    expect(log.h["2026-03-01"]).toBeUndefined()
  })

  it("addValue and setValue keep a ticked level", () => {
    let log = setCheck({}, "h", "2026-03-01", 0, true)
    log = addValue(log, "h", "2026-03-01", 2)
    expect(log.h["2026-03-01"]).toEqual({ value: 2, level: 0 })
    log = setValue(log, "h", "2026-03-01", 7)
    expect(log.h["2026-03-01"]).toEqual({ value: 7, level: 0 })
  })

  it("addValue increments and never goes below 0", () => {
    let log = addValue({}, "h", "2026-03-01", 2)
    log = addValue(log, "h", "2026-03-01", -5)
    expect(log.h["2026-03-01"]).toEqual({ value: 0 })
  })

  it("does not mutate the input", () => {
    const log = {}
    addValue(log, "h", "2026-03-01", 1)
    expect(log).toEqual({})
  })

  it("stopTimer adds elapsed time to the second", () => {
    const log = stopTimer({}, "h", "2026-03-01", 0, 125_000)
    expect(log.h["2026-03-01"].value).toBeCloseTo(125 / 60)
  })

  it("setSkip marks a day skipped and clears it again", () => {
    let log = setSkip({}, "h", "2026-03-01", true)
    expect(log.h["2026-03-01"]).toEqual({ value: 0, skipped: true })
    log = setSkip(log, "h", "2026-03-01", false)
    expect(log.h["2026-03-01"]).toBeUndefined()
  })

  it("toggleStep ticks and unticks a chain step for a day", () => {
    let steps = toggleStep({}, "2026-03-01", "s1")
    expect(steps["2026-03-01"]).toEqual(["s1"])
    steps = toggleStep(steps, "2026-03-01", "s1")
    expect(steps["2026-03-01"]).toEqual([])
  })
})

describe("timerDay", () => {
  it("counts a timer for the day it was started", () => {
    expect(timerDay("2026-03-18", new Date(2026, 2, 17, 23, 50).getTime())).toBe("2026-03-17")
    expect(timerDay("2026-03-18", new Date(2026, 2, 18, 7, 0).getTime())).toBe("2026-03-18")
  })
})

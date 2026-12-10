import { button, createHabit, openHabit, screen, startApp, tap, tapCount } from "./harness"

/** Maya: new to Tiny Habits, not techy. */
describe("Maya (Tiny Habits beginner)", () => {
  const recipe = { name: "Floss", tiny: "Floss one tooth", anchor: "Brush my teeth", celebration: "Yes!" }

  it("makes her first full habit recipe from an empty app in 6 taps or fewer", async () => {
    await startApp()
    await createHabit(recipe)
    expect(screen.getByText("Floss")).toBeTruthy()
    expect(tapCount()).toBeLessThanOrEqual(6)
  })

  it("sees her anchor on the Today card", async () => {
    await startApp()
    await createHabit(recipe)
    expect(screen.getByText("After: Brush my teeth")).toBeTruthy()
  })

  it("sees her recipe written out on the habit page", async () => {
    await startApp()
    await createHabit(recipe)
    await openHabit("Floss")
    expect(screen.getByText("After I brush my teeth, I will floss one tooth.")).toBeTruthy()
  })

  it("gets her celebration the moment she checks it off", async () => {
    await startApp()
    await createHabit(recipe)
    await tap(screen.getByRole("checkbox", { name: "Floss" }))
    expect(screen.getByText("Yes!")).toBeTruthy()
    expect(screen.getByText("1/1 done")).toBeTruthy()
  })

  it("undoes an accidental check with one tap", async () => {
    await startApp()
    await createHabit(recipe)
    const box = () => screen.getByRole("checkbox", { name: "Floss" })
    await tap(box())
    await tap(box())
    expect(screen.getByText("0/1 done")).toBeTruthy()
  })

  it("is told why she can't save a habit with no name", async () => {
    await startApp()
    await tap(button("New habit"))
    expect(button("Save").props.accessibilityState?.disabled).toBe(true)
    expect(screen.queryByText(/needs a name|add a name|name is required/i)).toBeTruthy()
  })
})

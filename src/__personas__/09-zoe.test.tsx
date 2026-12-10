import { button, goTab, screen, startApp, tap, toggle, type, wait, within } from "./harness"

/** Zoe: plans with the Plan tab before committing to habits. */
describe("Zoe (planning)", () => {
  async function planWith(behaviors: string[]) {
    await startApp()
    await goTab("Plan")
    await type(/^Goal/, "Sleep better")
    await tap(screen.getAllByRole("button", { name: "Add" })[0])
    for (const b of behaviors) {
      await type("A behavior that could help", b)
      await tap(screen.getAllByRole("button", { name: "Add" }).at(-1)!)
    }
  }
  /** The quadrant box whose label is `label`. */
  const cell = (label: string) => screen.getByText(label).parent!.parent!

  it("adds a goal and behaviors and sees them", async () => {
    await planWith(["Phone out of bedroom"])
    expect(screen.getByText("Sleep better")).toBeTruthy()
    expect(screen.getByText("Phone out of bedroom")).toBeTruthy()
  })

  it("doesn't see unrated behaviors marked as top picks", async () => {
    await planWith(["Phone out of bedroom"])
    expect(within(cell("Not rated") as never).getByText("Phone out of bedroom")).toBeTruthy()
    expect(screen.queryByText("Big impact · easy")).toBeNull()
  })

  it("moves a behavior by rating it", async () => {
    await planWith(["No coffee after 2pm"])
    await tap(screen.getByText("No coffee after 2pm"))
    await tap(toggle("Big impact"))
    await tap(toggle("Hard"))
    expect(within(cell("Big impact · hard") as never).getByText("No coffee after 2pm")).toBeTruthy()
  })

  it("gets the habit form with the name filled in from 'Make habit'", async () => {
    await planWith(["Phone out of bedroom"])
    await tap(screen.getByText("Phone out of bedroom"))
    await tap(button("Make habit"))
    await wait(300)
    expect(screen.getByDisplayValue("Phone out of bedroom")).toBeTruthy()
  })

  it("sees in the plan which behaviors are already habits", async () => {
    await planWith(["Phone out of bedroom"])
    await tap(screen.getByText("Phone out of bedroom"))
    await tap(button("Make habit"))
    await wait(300)
    await type("Floss one tooth", "Put phone in kitchen")
    await tap(button("Save"))
    await wait(300)
    expect(button("Open habit")).toBeTruthy()
    expect(screen.queryByText("Make habit")).toBeNull()
  })
})

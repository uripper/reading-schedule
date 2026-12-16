import { expect, it } from "vite-plus/test";
import { mount, must, empty, habit, day } from "./helpers/app.ts";

const press = (name: string) => {
    const b = [
        ...document.querySelectorAll<HTMLButtonElement>(
            ".routine-focus button",
        ),
    ].find((el) => el.textContent === name);
    if (!b) {
        throw new Error(name);
    }
    b.click();
};
it("starts a real daily habit from an anchor and a tiny action", () => {
    mount("#/today");
    must<HTMLInputElement>(".routine-focus [name=anchor]").value =
        "pour my coffee";
    must<HTMLInputElement>(".routine-focus [name=tiny]").value = "read a line";
    press("Save habit");
    expect(
        JSON.parse(localStorage.getItem("oblomov") ?? "{}").habits,
    ).toMatchObject([
        { name: "read a line", anchor: "pour my coffee", startDate: day },
    ]);
    expect(must(".routine-focus h2").textContent).toBe("read a line");
});
it("keeps the finished habit in focus while moving its row below unfinished habits", () => {
    const levels = [
        ...habit.levels,
        ...Array.from({ length: 20 }, (_, i) => ({
            label: "Stretch " + (i + 1),
            target: i + 2,
        })),
    ];
    mount("#/today", {
        ...empty,
        habits: [
            { ...habit, levels },
            { ...habit, id: "h2", name: "Water plants" },
        ],
    });
    press("Done");
    expect(must(".habit-card h3").textContent).toBe("Water plants");
    expect(must(".routine-focus h2").textContent).toBe("Floss");
    press("Log stretch");
    expect(must(".routine-focus").textContent).toContain("Stretch 2");
    must<HTMLInputElement>("#tiny-only").click();
    expect(must("main").textContent).not.toContain("Stretch 2");
    must<HTMLInputElement>("#tiny-only").click();
    expect(must(".routine-focus").textContent).toContain("Stretch 2");
    press("Next habit");
    expect(must(".routine-focus h2").textContent).toBe("Water plants");
});
it("opens the current habit from its row and offers the same destinations in the phone menu", () => {
    mount("#/today", {
        ...empty,
        habits: [habit, { ...habit, id: "h2", name: "Water plants" }],
    });
    must<HTMLButtonElement>('[aria-label="Focus Water plants"]').click();
    expect(must(".routine-focus h2").textContent).toBe("Water plants");
    expect(
        must("#appHeader [popovertarget]").getAttribute("popovertarget"),
    ).toBe("mobileNav");
    for (const nav of ["#appHeader", "#mobileNav"]) {
        expect(document.querySelectorAll(nav + " a .icon").length).toBe(
            document.querySelectorAll(nav + " a").length,
        );
    }
});

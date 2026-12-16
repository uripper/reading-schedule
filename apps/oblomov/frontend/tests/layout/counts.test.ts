import { shift, today } from "@oblomov/domain/dates";
// @vitest-environment node
/** A total and a stretch position are different quantities. */
import { expect, it, describe } from "vite-plus/test";
import { habit, empty } from "../helpers/app.ts";
import { CHROME, click, inPage, show, startRealApp } from "./real-app.ts";
const CHINS = {
    ...habit,
    name: "Chinups",
    kind: "count",
    unit: "chinups",
    levels: [1, 2, 3, 4, 10].map((target) => ({ target, label: "" })),
};
function saved() {
    return JSON.parse(localStorage.getItem("oblomov") ?? "{}");
}
function textOf(selector: string) {
    return document.querySelector(selector)?.textContent;
}
function total() {
    return document.querySelector<HTMLInputElement>("#dailyCount")?.value;
}
function enter(value: string) {
    const input = document.querySelector<HTMLInputElement>("#dailyCount");
    if (input) {
        input.value = value;
        input.dispatchEvent(new Event("change", { bubbles: true }));
    }
}
function example(value: number) {
    return {
        ...empty,
        app: "habit-track",
        version: 1,
        habits: [CHINS],
        log: { h1: { [today()]: { value } } },
    };
}
function setTargets() {
    const target = document.querySelector<HTMLInputElement>("#tinyTarget");
    const stretches = document.querySelector<HTMLInputElement>("#countTargets");
    if (target) {
        target.value = "5";
    }
    if (stretches) {
        stretches.value = "10, 15";
    }
}
describe.skipIf(!CHROME)("Daily counts", () => {
    startRealApp();
    it("requires five for completion after a target edit and keeps prior days", async () => {
        const yesterday = shift(today(), -1);
        await show("/today", {
            ...example(3),
            habits: [{ ...CHINS, unit: "pushups", startDate: yesterday }],
            log: { h1: { [yesterday]: { value: 1 }, [today()]: { value: 3 } } },
        });
        await click("#actionsBtn");
        await click("#editHabit");
        await inPage(setTargets);
        await click("#tinyForm button.primary");
        expect(await inPage(textOf, "#stats")).toBe("0 / 1");
        expect(await inPage(textOf, ".daily-counter")).toContain(
            "of 5 pushups",
        );
        const state = await inPage(saved);
        expect(state.habits[0].past[0].levels[0].target).toBe(1);
        expect(state.log.h1[yesterday].value).toBe(1);
        await show("/today", state);
        expect(await inPage(total)).toBe("3");
        await click("#increaseCount");
        expect(await inPage(textOf, "#stats")).toBe("0 / 1");
        await click("#increaseCount");
        expect(await inPage(textOf, "#stats")).toBe("1 / 1");
        expect(await inPage(textOf, "#countStretches summary")).toContain(
            "10 pushups",
        );
    });
    it("uses the target and the daily total independently for unit wording", async () => {
        const levels = [1, 3].map((target) => ({ target, label: "" }));
        await show("/today", {
            ...example(0),
            habits: [{ ...CHINS, unit: "thing", levels }],
        });
        expect(await inPage(textOf, ".daily-counter span")).toBe("things");
        await click("#increaseCount");
        expect(await inPage(textOf, ".daily-counter span")).toBe("thing");
        expect(await inPage(textOf, "#countStretches summary")).toBe(
            "Next stretch: 3 things",
        );
        await inPage(enter, "3");
        expect(await inPage(textOf, "#rows")).toContain("3 things");
        await click("#hnav");
        expect(await inPage(textOf, "#dates")).toContain("3 things");
        expect((await inPage(saved)).habits[0].unit).toBe("thing");
    });
    it("shows an existing count, adds one, and restores it in History", async () => {
        await show("/today", example(4));
        expect(await inPage(total)).toBe("4");
        await click("#increaseCount");
        const state = await inPage(saved);
        expect(state.log.h1[today()].value).toBe(5);
        await show("/today", state);
        expect(await inPage(total)).toBe("5");
        expect(await inPage(textOf, "#rows")).toContain("5 chinups");
        await click("#hnav");
        expect(await inPage(textOf, "#dates")).toContain("5 chinups");
    });
    it("sets a total directly, corrects it and clears it at zero", async () => {
        await show("/today", example(0));
        await inPage(enter, "5");
        expect(await inPage(total)).toBe("5");
        await click("#decreaseCount");
        expect(await inPage(total)).toBe("4");
        await inPage(enter, "0");
        expect(await inPage(textOf, "#stats")).toBe("0 / 1");
        expect((await inPage(saved)).log.h1?.[today()]).toBeUndefined();
    });
    it("enables counting for a simple habit", async () => {
        await show("/today", {
            ...example(0),
            habits: [
                {
                    ...habit,
                    anchor: "pour coffee",
                    levels: [{ target: 1, label: "Chinups" }],
                },
            ],
            log: {},
        });
        await click("#actionsBtn");
        await click("#editHabit");
        await click("#trackCount");
        await click("#tinyForm button.primary");
        await inPage(enter, "7");
        expect((await inPage(saved)).log.h1?.[today()]?.value).toBe(7);
    });
    it("opens the latest partial count even after an earlier completion", async () => {
        const yesterday = shift(today(), -1);
        await show("/today", {
            ...example(2),
            habits: [
                {
                    ...CHINS,
                    startDate: yesterday,
                    levels: [{ target: 5, label: "" }],
                },
            ],
            log: { h1: { [yesterday]: { value: 6 }, [today()]: { value: 2 } } },
        });
        expect(await inPage(textOf, "#stats")).toBe("0 / 1");
        await click("#firstHistory");
        expect(await inPage(textOf, "#dates")).toContain("2 chinups");
    });

    it("keeps a long list open when adjusting the count", async () => {
        const levels = Array.from({ length: 21 }, (_, i) => ({
            target: i + 1,
            label: "",
        }));
        await show("/today", {
            ...example(18),
            habits: [{ ...CHINS, levels }],
        });
        await click("#countStretches summary");
        await click("#increaseCount");
        expect(await inPage(textOf, "#countStretches[open] summary")).toContain(
            "20 chinups",
        );
        await click("#countStretches li:last-child button");
        expect(await inPage(total)).toBe("21");
    });
    it("shows the next stretch, keeps all targets accessible and respects Tiny only", async () => {
        await show("/today", example(5));
        expect(await inPage(textOf, "#countStretches summary")).toContain(
            "Next stretch: 10 chinups",
        );
        await click("#countStretches summary");
        expect(await inPage(textOf, "#countStretches")).toContain(
            "✓ 4 chinups",
        );
        await click("#countStretches button");
        expect(await inPage(total)).toBe("10");
        expect(await inPage(textOf, "#countStretches summary")).toContain(
            "All stretches reached",
        );
        await click("#tiny");
        expect(await inPage(textOf, "#countStretches")).toBeUndefined();
        expect(await inPage(total)).toBe("10");
    });
});

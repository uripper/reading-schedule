// @vitest-environment node
/** The selected habit follows the filtered list, independently of logging. */
import { describe, expect, it } from "vite-plus/test";
import { habit } from "../helpers/app.ts";
import { CHROME, click, inPage, show, startRealApp } from "./real-app.ts";
import { seed } from "./seed.ts";

const habits = ["Open French book", "Walk", "Open notebook"].map((name, i) => ({
    ...habit,
    id: String(i),
    name,
    anchor: "",
}));
const DATA = {
    ...seed,
    habits,
    log: {},
    chains: [],
    aspirations: [],
    timers: {},
};

function selection() {
    return document.querySelector("#focus h1")?.textContent;
}
function search() {
    const field = document.querySelector<HTMLInputElement>("#search");
    if (field) {
        field.value = "open";
        field.dispatchEvent(new Event("input", { bubbles: true }));
    }
}
function border() {
    const item = document.getElementById("trace");
    return item && getComputedStyle(item).borderTopWidth;
}
function position() {
    return document.querySelector(".habitHead #habitNav #habitPosition")
        ?.textContent;
}
function cue() {
    return document.querySelector("#focus p")?.textContent;
}
describe.skipIf(!CHROME)("Habit navigation", () => {
    startRealApp();
    it("styles View history as a menu item and omits missing anchors", async () => {
        await show("/today", DATA);
        await click("#actionsBtn");
        expect(await inPage(border)).toBe("0px");
        expect(await inPage(cue)).toBeFalsy();
    });
    it("cycles both ways through search results, including completed habits", async () => {
        await show("/today", DATA);
        await inPage(search);
        expect(await inPage(position)).toBe("1 of 2");
        await click("#previous");
        expect(await inPage(position)).toBe("2 of 2");
        expect(await inPage(selection)).toBe("Open notebook");
        await click("#mark");
        await click("#next");
        expect(await inPage(selection)).toBe("Open French book");
        await click("#next");
        expect(await inPage(selection)).toBe("Open notebook");
    });
});

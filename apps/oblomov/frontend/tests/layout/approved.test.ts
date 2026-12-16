// @vitest-environment node
/** Contract for the approved UI, exercised against the shipped page, not a mock mount. */
import { describe, expect, it } from "vite-plus/test";
import { CHROME, click, inPage, show, startRealApp } from "./real-app.ts";
import { seed } from "./seed.ts";

function visible(selector: string) {
    return Boolean(document.querySelector(selector)?.getClientRects().length);
}
function fill(values: Record<string, string>) {
    for (const [id, value] of Object.entries(values)) {
        const element = document.getElementById(id) as HTMLInputElement;
        element.value = value;
        element.dispatchEvent(new Event("input", { bubbles: true }));
    }
}
function saved() {
    return JSON.parse(localStorage.getItem("oblomov") ?? "{}");
}
async function visitAll() {
    const panels = {
        mnav: "manageHabits",
        pnav: "plans",
        vnav: "review",
        hnav: "history",
        settingsBtn: "account",
        rnav: "routine",
    };
    async function visit([button, panel]: [string, string]) {
        await click("#" + button);
        expect(await inPage(visible, "#" + panel), panel).toBe(true);
    }
    await Object.entries(panels).reduce(async (before, item) => {
        await before;
        await visit(item);
    }, Promise.resolve());
}
describe.skipIf(!CHROME)("Approved Oblomov interface", () => {
    startRealApp();
    it("starts with an anchor and records repetitions in the account store", async () => {
        await show("/today", {
            app: "habit-track",
            version: 1,
            habits: [],
            log: {},
        });
        expect(await inPage(visible, "#firstForm")).toBe(true);
        await inPage(fill, {
            cueFirst: "pour coffee",
            actionFirst: "read one line",
        });
        await click("#firstForm button", "Save habit");
        await click("#mark");
        await click("#repeat");
        const state = await inPage(saved);
        expect(state.habits).toHaveLength(1);
        expect(state.habits[0].anchor).toBe("pour coffee");
        expect(Object.values(state.log[state.habits[0].id])[0]).toMatchObject({
            repetitions: [{}, {}],
        });
        await show("/today", state);
        expect(await inPage(visible, "#ribbon")).toBe(true);
    });
    it("uses the six destinations and includes Account in Settings", async () => {
        await show("/today", seed, { width: 1280, height: 900 });
        await visitAll();
        expect(await inPage(visible, "#scale")).toBe(false);
    });
});

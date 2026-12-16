// @vitest-environment node
/** Measure the actual destinations, including their menus and editors, in the built app. */
import { describe, expect, it } from "vite-plus/test";
import { sidewaysOverflow, spillingText, invisibleChoices } from "./checks.ts";
import { cutPlaceholders } from "./look-checks.ts";
import {
    CHROME,
    DESKTOP,
    PHONE,
    click,
    inPage,
    show,
    startRealApp,
} from "./real-app.ts";
import { seed } from "./seed.ts";

const SCREENS = [
    ["Today", "rnav", "routine"],
    ["Habits", "mnav", "manageHabits"],
    ["Plans", "pnav", "plans"],
    ["Review", "vnav", "review"],
    ["History", "hnav", "history"],
    ["Settings", "settingsBtn", "settings"],
] as const;

function visible(id: string) {
    return Boolean(document.getElementById(id)?.getClientRects().length);
}
function header() {
    const tabs = [...document.querySelectorAll("#destinations nav button")];
    return {
        title: document.getElementById("currentPage")?.textContent.trim(),
        icons: tabs.filter((t) => t.querySelector('svg[aria-hidden="true"]'))
            .length,
        selected: tabs
            .filter((t) => t.getAttribute("aria-pressed") === "true")
            .map((t) => t.id),
        height: document.querySelector("header")?.getBoundingClientRect()
            .height,
    };
}
function account() {
    return document.querySelector("#settings #account")?.textContent;
}
function canvasColors(id: string) {
    const canvas = document.getElementById(id) as HTMLCanvasElement;
    const drawing = canvas.getContext("2d");
    if (!drawing) {
        return 0;
    }
    const data = drawing.getImageData(0, 0, canvas.width, canvas.height).data;
    return new Set(new Uint32Array(data.buffer)).size;
}
async function checkScreen(panel: string) {
    expect(await inPage(visible, panel)).toBe(true);
    expect(await inPage(sidewaysOverflow)).toEqual([]);
    expect(await inPage(spillingText)).toEqual([]);
    expect(await inPage(invisibleChoices)).toEqual([]);
    expect(await inPage(cutPlaceholders)).toEqual([]);
}
async function checkContent(panel: string) {
    if (panel === "settings") {
        expect(await inPage(account)).toContain("Account");
    }
    if (panel === "history") {
        expect(await inPage(canvasColors, "art")).toBeGreaterThan(30);
    }
    if (panel === "routine") {
        expect(await inPage(canvasColors, "ribbon")).toBeGreaterThan(30);
    }
}
function screensAt(size: typeof PHONE) {
    const phone = size.width < 980;
    it.each(SCREENS)(
        "opens %s and keeps its contents inside the window",
        async (title, button, panel) => {
            await show("/today", seed, size);
            expect(await inPage(visible, "mobileNav")).toBe(phone);
            if (phone) {
                await click("#mobileNav");
            }
            await click("#" + button);
            const bar = await inPage(header);
            expect(bar.selected).toEqual([button]);
            expect(bar.icons).toBe(6);
            expect(bar.height).toBeLessThanOrEqual(phone ? 64 : 82);
            if (phone) {
                expect(bar.title).toBe(title);
            }
            await checkScreen(panel);
            await checkContent(panel);
        },
    );
}
function editorsAt(size: typeof PHONE) {
    it("keeps the anchor, schedule, pearl help and stretches available in the editor", async () => {
        await show("/today", seed, size);
        await click("#actionsBtn");
        await click("#editHabit");
        await checkScreen("tinyForm");
        expect(await inPage(visible, "moment")).toBe(true);
        expect(await inPage(visible, "action")).toBe(true);
        await click("#hintBtn");
        expect(await inPage(visible, "hint")).toBe(true);
    });
    it("opens the filters and keeps search and the habit list visible", async () => {
        await show("/today", seed, size);
        await click("#filtersBtn");
        await checkScreen("filterBox");
        expect(await inPage(visible, "search")).toBe(true);
        expect(await inPage(visible, "rows")).toBe(true);
    });
}
describe.skipIf(!CHROME)("Oblomov layout", { timeout: 60000 }, () => {
    startRealApp();
    describe.each([PHONE, DESKTOP])("at $width px", (size) => {
        screensAt(size);
        editorsAt(size);
    });
});

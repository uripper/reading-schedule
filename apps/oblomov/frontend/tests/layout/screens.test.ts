// @vitest-environment node
/**
 * Layout, measured in real Chromium on the built app: what the personas saw on screen and the text-only
 * tests could not. Set OBLOMOV_CHROME to a Chromium binary; `pnpm run test:layout` builds first.
 */
import { describe, expect, it } from "vite-plus/test";
import {
    invisibleChoices,
    looseGroups,
    nameOffRecipe,
    raggedStacks,
    offHeadingByText,
    shortTabs,
    sidewaysOverflow,
    stretchedButtons,
    strayDoneMarks,
    sunkenHeadings,
    spillingText,
    strayHints,
    unequalWidths,
    unevenMiddles,
    wrappedRows,
} from "./checks.ts";
import {
    backgroundContrast,
    borderedQuietButtons,
    crampedKeys,
    loudLadders,
    differentBackgrounds,
    muddyCards,
    plainLooking,
    smallNames,
    squareRadios,
    underlinedTabs,
    wrongSwatches,
    centeredText,
    cutPlaceholders,
    tallText,
} from "./look-checks.ts";
import {
    CHROME,
    DESKTOP,
    expand,
    inPage,
    PHONE,
    show,
    startRealApp,
} from "./real-app.ts";
import { seed } from "./seed.ts";

const SCREENS = [
    "/today",
    "/habit/edit",
    "/habit/edit?id=push",
    "/habit/med",
    "/habit/floss",
    "/stats",
    "/plan",
    "/chains",
    "/chain/morning",
    "/account",
];
const SIZES = [PHONE, DESKTOP];

describe.skipIf(!CHROME)("Layout", { timeout: 60_000 }, () => {
    startRealApp();

    describe.each(SIZES)("at $width px", (size) => {
        it.each(SCREENS)("keeps %s inside the window", async (route) => {
            await show(route, seed, size);
            expect(await inPage(sidewaysOverflow)).toEqual([]);
        });

        it.each(SCREENS)(
            "fits every button's words inside it on %s",
            async (route) => {
                await show(route, seed, size);
                expect(await inPage(spillingText)).toEqual([]);
            },
        );

        it.each(SCREENS)(
            "fits each field's example inside it on %s",
            async (route) => {
                await show(route, seed, size);
                expect(await inPage(cutPlaceholders)).toEqual([]);
            },
        );

        it.each(SCREENS)(
            "draws every radio and checkbox as a box you can see on %s",
            async (route) => {
                await show(route, seed, size);
                expect(await inPage(invisibleChoices)).toEqual([]);
            },
        );

        it("keeps a stepper, its unit, and a timer's buttons on one line", async () => {
            await show("/today", seed, size);
            expect(await inPage(wrappedRows, ".control-row")).toEqual([]);
        });

        it("keeps the Done mark on the habit's name line", async () => {
            await show("/today", seed, size);
            expect(await inPage(unevenMiddles, ".habit-card-heading")).toEqual(
                [],
            );
        });

        it("groups each level's name, target, and Remove together", async () => {
            await show("/habit/edit?id=push", seed, size);
            expect(await inPage(looseGroups, ".level-row")).toEqual([]);
        });

        it("keeps each hint with the field it explains", async () => {
            await show("/habit/edit?id=push", seed, size);
            expect(await inPage(strayHints)).toEqual([]);
        });

        it("shows each color choice, chosen or not, in its own color", async () => {
            await show("/habit/edit?id=push", seed, size);
            expect(await inPage(wrongSwatches)).toEqual([]);
        });

        it("lines up the Back up and Export buttons", async () => {
            await show("/stats", seed, size);
            const tops = await inPage(() =>
                [...document.querySelectorAll("main .action-row .btn")]
                    .filter((b) =>
                        ["Back up", "Export CSV"].includes(b.textContent),
                    )
                    .map((b) => Math.round(b.getBoundingClientRect().top)),
            );
            expect(tops).toHaveLength(2);
            expect(new Set(tops).size).toBe(1);
        });

        it("uses the chart's own colors in the history key", async () => {
            await show("/habit/floss", seed, size);
            expect(
                await inPage(
                    differentBackgrounds,
                    ".key-swatch.done",
                    ".heatmap-day.done",
                ),
            ).toEqual([]);
        });

        it("makes delete buttons look different from ordinary ones", async () => {
            await show("/habit/floss", seed, size);
            expect(await inPage(plainLooking, ".btn-danger")).toEqual([]);
        });

        it("starts page and group actions at their headings' edges", async () => {
            await show("/habit/floss", seed, size);
            expect(await inPage(offHeadingByText, "Back to Today")).toEqual([]);
            await show("/today", seed, size);
            expect(
                await inPage(
                    offHeadingByText,
                    "Edit chain",
                    ".habit-group .group-title",
                ),
            ).toEqual([]);
        });

        it("uses the charts' own colors for missed days in their keys", async () => {
            await show("/habit/floss", seed, size);
            expect(
                await inPage(
                    differentBackgrounds,
                    ".key-swatch.missed",
                    ".heatmap-day.missed",
                ),
            ).toEqual([]);
            await show("/stats", seed, size);
            expect(
                await inPage(
                    differentBackgrounds,
                    ".key-swatch.missed",
                    ".bar-missed",
                ),
            ).toEqual([]);
        });

        it("tells done days from missed ones at a glance", async () => {
            await show("/habit/floss", seed, size);
            expect(
                await inPage(
                    backgroundContrast,
                    ".heatmap-day.done",
                    ".heatmap-day.missed",
                ),
            ).toBeGreaterThanOrEqual(3);
        });

        it("spaces each key swatch from its word", async () => {
            await show("/habit/floss", seed, size);
            expect(await inPage(crampedKeys)).toEqual([]);
        });

        it("shows a finished card in its habit's own color", async () => {
            await show("/today", seed, size);
            await expand("No plan");
            expect(await inPage(muddyCards)).toEqual([]);
        });

        it("lines up the day with Previous day and Next day", async () => {
            await show("/habit/floss", seed, size);
            expect(await inPage(unevenMiddles, ".log-day .action-row")).toEqual(
                [],
            );
        });

        it.each(["/stats", "/chains"])(
            "reads list rows from the left on %s",
            async (route) => {
                await show(route, seed, size);
                expect(await inPage(centeredText, "main .list-row")).toEqual(
                    [],
                );
            },
        );

        it("keeps stat labels to two lines", async () => {
            await show("/stats", seed, size);
            expect(await inPage(tallText, ".stat-tile > span", 2)).toEqual([]);
        });

        it("keeps a chain step's recipe to two lines", async () => {
            await show("/chain/morning", seed, size);
            expect(await inPage(tallText, ".chain-step-text > *", 2)).toEqual(
                [],
            );
        });

        it.each(["/habit/edit", "/habit/edit?id=push"])(
            "draws radios round on %s",
            async (route) => {
                await show(route, seed, size);
                expect(await inPage(squareRadios)).toEqual([]);
            },
        );

        it.each(["/chain/morning", "/habit/floss", "/today"])(
            "draws quiet buttons without a border on %s",
            async (route) => {
                await show(route, seed, size);
                expect(await inPage(borderedQuietButtons)).toEqual([]);
            },
        );

        it("draws navigation as tabs, not underlined links", async () => {
            await show("/today", seed, size);
            expect(await inPage(underlinedTabs)).toEqual([]);
            expect(await inPage(shortTabs, 44)).toEqual([]);
        });

        it("starts each habit's name at its recipe's left edge", async () => {
            await show("/today", seed, size);
            await expand("No plan");
            expect(await inPage(nameOffRecipe)).toEqual([]);
        });

        it("stacks a habit's levels in one even column", async () => {
            await show("/today", seed, size);
            await expand("No plan");
            expect(await inPage(raggedStacks, ".level-ladder")).toEqual([]);
        });

        it("fills only the highest level reached, so a long ladder stays calm", async () => {
            await show("/today", seed, size);
            await expand("No plan");
            expect(await inPage(loudLadders)).toEqual([]);
        });

        it("reads a long habit name from the left", async () => {
            await show("/today", seed, size);
            await expand("No plan");
            expect(
                await inPage(centeredText, "main .habit-card h3 .btn-heading"),
            ).toEqual([]);
        });

        it("starts each card with its name at the top", async () => {
            await show("/today", seed, size);
            await expand("No plan");
            expect(await inPage(sunkenHeadings, 32)).toEqual([]);
        });

        it("puts Done right after the habit's name", async () => {
            await show("/today", seed, size);
            await expand("No plan");
            expect(await inPage(strayDoneMarks, 24)).toEqual([]);
        });

        it("sets each habit's name at least as large as anything else on its card", async () => {
            await show("/today", seed, size);
            await expand("No plan");
            expect(await inPage(smallNames)).toEqual([]);
        });
    });

    it.each(["/habit/floss", "/chain/morning", "/stats"])(
        "sizes buttons to their words on %s at a desktop width",
        async (route) => {
            await show(route, seed, DESKTOP);
            expect(await inPage(stretchedButtons)).toEqual([]);
        },
    );

    it("gives every card on Today the same width on a desktop", async () => {
        await show("/today", seed, DESKTOP);
        await expand("No plan");
        expect(await inPage(unequalWidths, "main .habit-card")).toEqual([]);
    });
});

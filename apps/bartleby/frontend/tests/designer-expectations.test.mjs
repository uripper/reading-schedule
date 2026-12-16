/**
 * Lucia and Tomas, interface designers: rules of usability that hold whatever
 * the style, from hierarchy and alignment to forgiving a mistake.
 */
import assert from "node:assert/strict";

import { expectInEveryView, PHONE, reviewViews } from "./helpers/app-views.mjs";
import {
    appTest,
    check,
    click,
    inPage,
    pressEscape,
    SCREENS,
    showScreen,
    startRealApp,
} from "./helpers/real-app.mjs";

const LONGEST_LINE_CHARACTERS = 80;
const READING_LEADING = 1.5;
const WIDTHS_PX = [320, 480, 481, 768, 920, 921, 1320, 1321, 1920, 3840];
const MOST_TYPE_SIZES = 8;

startRealApp();

expectInEveryView({
    "interaction designer: a view has at most one primary action": [
        "layout",
        "competingPrimaryActions",
    ],
    "interaction designer: whatever can be pressed shows a pointer": [
        "layout",
        "wrongCursors",
    ],
    "visual designer: controls in a row are equally tall": [
        "layout",
        "unevenRows",
    ],
    "visual designer: no text is cut off": ["layout", "clippedText"],
    "typographer: lines are short enough to follow": [
        "layout",
        "longLines",
        LONGEST_LINE_CHARACTERS,
    ],
    "typographer: paragraphs have room between their lines": [
        "layout",
        "tightParagraphs",
        READING_LEADING,
    ],
});

expectInEveryView(
    {
        "mobile designer: a phone shows every control uncovered": [
            "layout",
            "coveredControls",
        ],
        "mobile designer: a phone cuts off no text": ["layout", "clippedText"],
        "mobile designer: a phone view has at most one primary action": [
            "layout",
            "competingPrimaryActions",
        ],
    },
    { size: PHONE },
);

for (const WIDTH of WIDTHS_PX) {
    appTest(
        `responsive designer: no screen scrolls sideways at ${WIDTH}px`,
        async () => {
            const FOUND = await reviewViews(
                () => check("layout", "sidewaysOverflow"),
                {
                    size: { width: WIDTH, height: 900 },
                    views: SCREENS.map((screen) => ({
                        name: screen,
                        open: (size) => showScreen(screen, size),
                    })),
                },
            );
            assert.deepEqual(FOUND, {});
        },
    );
}

appTest(
    "visual designer: the heading stays put from screen to screen",
    async () => {
        const PLACES = new Set();
        for (const SCREEN of SCREENS) {
            // oxlint-disable-next-line no-await-in-loop -- One browser shows one screen at a time.
            await showScreen(SCREEN);
            // oxlint-disable-next-line no-await-in-loop -- The screen must stay open.
            const PLACE = await check("layout", "headingPosition");
            PLACES.add(JSON.stringify(PLACE));
        }
        assert.equal(PLACES.size, 1, [...PLACES].join(" "));
    },
);

appTest("typographer: a screen uses a small set of type sizes", async () => {
    for (const SCREEN of SCREENS) {
        // oxlint-disable-next-line no-await-in-loop -- One browser shows one screen at a time.
        await showScreen(SCREEN);
        // oxlint-disable-next-line no-await-in-loop -- The screen must stay open.
        const SIZES = await check("layout", "typeSizes");
        assert.ok(SIZES.length <= MOST_TYPE_SIZES, `${SCREEN}: ${SIZES}`);
    }
});

appTest(
    "interaction designer: removing a session asks first, with Cancel ready",
    async () => {
        await showScreen("today");
        const COUNT = () =>
            inPage(
                () =>
                    document.querySelectorAll("#todayCarouselTrack > *").length,
            );
        const BEFORE = await COUNT();
        await click("#todayRemoveSessionBtn");
        assert.equal(
            await check("focus", "isFocused", ".action-confirm-cancel"),
            true,
        );
        await pressEscape();
        assert.equal(await COUNT(), BEFORE);
    },
);

appTest(
    "interaction designer: completing a session can be undone",
    async () => {
        await showScreen("today");
        const STATE = () =>
            inPage(() =>
                document
                    .querySelector("#todayLogSessionBtn")
                    .getAttribute("aria-pressed"),
            );
        await click("#todayLogSessionBtn");
        assert.equal(await STATE(), "true");
        await click("#todayLogSessionBtn");
        assert.equal(await STATE(), "false");
    },
);

appTest(
    "interaction designer: the current screen is marked by more than color",
    async () => {
        await showScreen("books");
        const WEIGHTS = await inPage(() =>
            ["#tab-btn-books", "#tab-btn-stats"].map((selector) =>
                Number(
                    getComputedStyle(document.querySelector(selector))
                        .fontWeight,
                ),
            ),
        );
        assert.ok(WEIGHTS[0] > WEIGHTS[1], WEIGHTS.join(" "));
    },
);

for (const { size: SIZE, view: VIEW } of [
    { size: undefined, view: "desktop" },
    { size: PHONE, view: "phone" },
]) {
    appTest(
        `interaction designer on ${VIEW}: Add book starts in Find book`,
        async () => {
            await showScreen("books", SIZE);
            await click("#addBookBtn");
            assert.equal(
                await inPage(() => document.activeElement?.id),
                "bookSearchInput",
            );
        },
    );
}

appTest(
    "interaction designer: editing a book starts at its title",
    async () => {
        await showScreen("books");
        await click(".edit-book-btn");
        assert.equal(
            await inPage(() => document.activeElement?.id),
            "bookTitleInput",
        );
    },
);

appTest(
    "interaction designer: a book without a title is not saved, and says why",
    async () => {
        await showScreen("books");
        await click("#addBookBtn");
        await click("#saveBookBtn");
        const STATE = await inPage(() => ({
            isOpen: document.querySelector("#bookDialog").open,
            problem: document
                .querySelector("#bookDialog [role='alert']")
                ?.textContent.trim(),
            titleIsFocused:
                document.activeElement ===
                document.querySelector("#bookTitleInput"),
            titleIsInvalid:
                document.querySelector("#bookTitleInput").ariaInvalid,
        }));
        assert.equal(STATE.isOpen, true);
        assert.ok(STATE.problem, JSON.stringify(STATE));
        assert.equal(STATE.titleIsFocused, true);
        assert.equal(STATE.titleIsInvalid, "true");
    },
);

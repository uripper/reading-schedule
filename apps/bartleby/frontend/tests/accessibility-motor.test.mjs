/** Kenji, a motor-access specialist: a keyboard or an unsteady hand is enough. */
import assert from "node:assert/strict";

import {
    DIALOGS,
    expectInEveryView,
    PHONE,
    reviewViews,
    VIEWS,
} from "./helpers/app-views.mjs";
import {
    appTest,
    check,
    click,
    inPage,
    press,
    pressEscape,
    pressTab,
    showScreen,
    startRealApp,
    touch,
} from "./helpers/real-app.mjs";

const MINIMUM_TARGET_PX = 24;
const TOUCH_TARGET_PX = 44;
const JOINED_TARGET_PX = 36;
const SPARE_STOPS = 6;

startRealApp();

expectInEveryView({
    "keyboard user: focus can always be seen": [
        "focus",
        "unmarkedFocus",
        { inSystemColors: false },
    ],
    "keyboard user: nothing jumps ahead in the tab order": [
        "semantics",
        "positiveTabStops",
    ],
    "reader with a tremor: every target is at least 24 pixels": [
        "layout",
        "smallTargets",
        MINIMUM_TARGET_PX,
    ],
    "reader with a tremor: nothing lies over the middle of a target": [
        "layout",
        "coveredControls",
    ],
});

expectInEveryView(
    {
        "touch user: every target is a full fingertip": [
            "layout",
            "smallTargets",
            TOUCH_TARGET_PX,
            JOINED_TARGET_PX,
        ],
    },
    {
        prepare: () => touch(true),
        restore: () => touch(false),
        size: PHONE,
    },
);

expectInEveryView({
    "reader with vertigo: nothing moves once motion is turned off": [
        "layout",
        "movement",
    ],
});

/** Tabs through a whole view, noting every stop. */
async function tour() {
    await check("focus", "startOfPage");
    const EXPECTED = await check("focus", "reachable");
    const STOPS = [];
    for (let stop = 0; stop < EXPECTED.length + SPARE_STOPS; stop += 1) {
        // oxlint-disable-next-line no-await-in-loop -- Focus moves one stop at a time.
        await pressTab();
        // oxlint-disable-next-line no-await-in-loop -- Each stop is seen before the next.
        STOPS.push(await check("focus", "focused"));
    }
    return { expected: EXPECTED, stops: STOPS.filter(Boolean) };
}

async function tourProblems() {
    const { expected: EXPECTED, stops: STOPS } = await tour();
    const VISITED = new Set(STOPS.map(({ key }) => key));
    return [
        ...EXPECTED.filter(({ key }) => !VISITED.has(key)).map(
            ({ name }) => `never reached: ${name}`,
        ),
        ...STOPS.filter(({ isOnScreen }) => !isOnScreen).map(
            ({ name }) => `off screen: ${name}`,
        ),
        ...STOPS.filter(({ isCovered }) => isCovered).map(
            ({ name }) => `behind something: ${name}`,
        ),
    ];
}

appTest(
    "keyboard user: Tab reaches every control, in view and uncovered",
    async () => {
        // The month is a popover that closes when a tour from the top begins.
        const TOURED = VIEWS.filter(({ name }) => name !== "the month picker");
        assert.deepEqual(
            await reviewViews(tourProblems, { views: TOURED }),
            {},
        );
    },
);

appTest("keyboard user: the first stop skips the navigation", async () => {
    await showScreen("today");
    await check("focus", "startOfPage");
    // A fresh page starts at the top; a click may have moved the start.
    await inPage(() => document.querySelector(".skip-link").focus());
    assert.equal(await check("focus", "isFocused", ".skip-link"), true);
    await press("Enter", { keyCode: 13 });
    assert.equal(await check("focus", "isFocused", "#mainContent"), true);
});

appTest("keyboard user: arrow keys move between the screens", async () => {
    await showScreen("today");
    await inPage(() => document.querySelector("#tab-btn-today").focus());
    await press("ArrowRight", { keyCode: 39 });
    assert.equal(await check("focus", "isFocused", "#tab-btn-books"), true);
    await press("Home", { keyCode: 36 });
    assert.equal(await check("focus", "isFocused", "#tab-btn-today"), true);
});

for (const { dialog, opener, screen } of DIALOGS) {
    appTest(
        `keyboard user: ${opener} opens a dialog, and Escape returns to it`,
        async () => {
            await showScreen(screen);
            await click(opener);
            assert.equal(await check("focus", "focusIsInside", dialog), true);
            await pressEscape();
            assert.equal(
                await inPage(
                    () => document.querySelector("dialog:modal") === null,
                ),
                true,
            );
            assert.equal(await check("focus", "isFocused", opener), true);
        },
    );
}

appTest(
    "keyboard user: the month opens on a day, and Escape returns to the date",
    async () => {
        await showScreen("schedule");
        await click("#calendarDayBtn");
        assert.equal(
            await check("focus", "isFocused", ".day.is-selected"),
            true,
        );
        await press("ArrowRight", { keyCode: 39 });
        assert.equal(await check("focus", "focusIsInside", "#calendar"), true);
        await pressEscape();
        assert.equal(
            await check("focus", "isFocused", "#calendarDayBtn"),
            true,
        );
    },
);

appTest(
    "keyboard user: an edited session returns focus when Escape cancels it",
    async () => {
        await showScreen("schedule");
        await click(".btn-session-edit");
        await pressEscape();
        assert.equal(
            await check("focus", "isFocused", ".btn-session-edit"),
            true,
        );
    },
);

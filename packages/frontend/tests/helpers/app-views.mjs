/** The views an expert reviews: every screen, and everything that opens. */
import assert from "node:assert/strict";

import {
    appTest,
    check,
    click,
    inPage,
    SCREENS,
    showScreen,
} from "./real-app.mjs";

const SETTINGS_SECTIONS = ["days-off", "experience", "account"];

function opened(name, screen, open) {
    return {
        name,
        open: async (size) => {
            await showScreen(screen, size);
            await open();
        },
    };
}

async function startMassEdit() {
    await inPage(() => {
        [...document.querySelectorAll("#tab-books button")]
            .find((button) => button.textContent.includes("Mass Edit"))
            .click();
    });
}

const PLAIN = SCREENS.map((screen) => ({
    name: `the ${screen} screen`,
    open: (size) => showScreen(screen, size),
}));

export const DIALOGS = [
    { dialog: "#bookDialog", opener: "#addBookBtn", screen: "books" },
    { dialog: "#helpDialog", opener: "#helpBtn", screen: "today" },
    {
        dialog: "dialog:modal",
        opener: "#todayRemoveSessionBtn",
        screen: "today",
    },
    {
        dialog: "dialog:modal",
        opener: "#todayCarouselTrack > :last-child",
        screen: "today",
    },
];

export const VIEWS = [
    ...PLAIN,
    ...SETTINGS_SECTIONS.map((section) =>
        opened(`the ${section} settings`, "settings", () =>
            click(`[data-settings-section-target="${section}"]`),
        ),
    ),
    ...DIALOGS.map(({ opener, screen }) =>
        opened(`the dialog opened by ${opener}`, screen, () => click(opener)),
    ),
    opened("the month picker", "schedule", () => click("#calendarDayBtn")),
    opened("a session being edited", "schedule", () =>
        click(".btn-session-edit"),
    ),
];

/** Kept apart because it changes what every book card shows. */
export const MASS_EDIT = opened("mass edit", "books", startMassEdit);

export const PHONE = { width: 360, height: 740 };
export const SMALLEST = { width: 320, height: 640 };

/** Opens every view in turn and lists what a check finds under its name. */
export async function reviewViews(run, { size, views = VIEWS } = {}) {
    const FOUND = {};
    for (const VIEW of views) {
        // oxlint-disable-next-line no-await-in-loop -- One browser shows one view at a time.
        await VIEW.open(size);
        // oxlint-disable-next-line no-await-in-loop -- The view must stay open while it is checked.
        const PROBLEMS = await run(VIEW);
        if (PROBLEMS.length > 0) {
            FOUND[VIEW.name] = [...new Set(PROBLEMS)];
        }
    }
    return FOUND;
}

/**
 * Registers one test per expectation. Each is `[module, check, ...arguments]`
 * from `helpers/page/`; all are measured in one pass, because opening a view
 * takes far longer than checking it.
 */
export function expectInEveryView(expectations, options = {}) {
    let pass;
    for (const TITLE of Object.keys(expectations)) {
        appTest(
            TITLE,
            async () => {
                pass ??= inspect(expectations, options);
                assert.deepEqual((await pass)[TITLE] ?? {}, {});
            },
            { todo: options.todo },
        );
    }
}

/** Runs every check on every view, keeping what each expectation found. */
async function inspect(expectations, options) {
    const FOUND = {};
    await options.prepare?.();
    await reviewViews(async (view) => {
        for (const [TITLE, [MODULE, NAME, ...ARGS]] of Object.entries(
            expectations,
        )) {
            // oxlint-disable-next-line no-await-in-loop -- One page runs one check at a time.
            const PROBLEMS = await check(MODULE, NAME, ...ARGS);
            if (PROBLEMS.length > 0) {
                FOUND[TITLE] ??= {};
                FOUND[TITLE][view.name] = [...new Set(PROBLEMS)];
            }
        }
        return [];
    }, options);
    await options.restore?.();
    return FOUND;
}

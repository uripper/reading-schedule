/** Amara, a screen-reader specialist: everything seen is also said, once, clearly. */
import assert from "node:assert/strict";

import {
    expectInEveryView,
    MASS_EDIT,
    reviewViews,
    VIEWS,
} from "./helpers/app-views.mjs";
import {
    accessibilityTree,
    appTest,
    check,
    inPage,
    markupOf,
    SCREENS,
    showScreen,
    startRealApp,
} from "./helpers/real-app.mjs";

const NAMED_ROLES = new Set([
    "button",
    "checkbox",
    "combobox",
    "DisclosureTriangle",
    "dialog",
    "img",
    "image",
    "link",
    "listbox",
    "navigation",
    "option",
    "progressbar",
    "radio",
    "searchbox",
    "slider",
    "spinbutton",
    "switch",
    "tab",
    "tablist",
    "textbox",
]);
const DISTINCT_ROLES = new Set([
    "button",
    "checkbox",
    "combobox",
    "DisclosureTriangle",
    "spinbutton",
    "textbox",
]);

startRealApp();

expectInEveryView({
    "screen-reader specialist: every reference between elements resolves": [
        "semantics",
        "brokenReferences",
    ],
    "screen-reader specialist: no two elements share an id": [
        "semantics",
        "duplicateIds",
    ],
    "screen-reader specialist: options, cells, and tabs sit in what owns them":
        ["semantics", "orphanedRoles"],
    "screen-reader specialist: only roles that can be selected say so": [
        "semantics",
        "unsupportedSelection",
    ],
    "screen-reader specialist: no control hides inside another": [
        "semantics",
        "nestedControls",
    ],
    "screen-reader specialist: nothing hidden from speech takes focus": [
        "semantics",
        "hiddenButFocusable",
    ],
    "screen-reader specialist: live regions speak a message, not a screen": [
        "semantics",
        "chattyRegions",
    ],
    "screen-reader specialist: headings never skip a level": [
        "semantics",
        "skippedHeadings",
    ],
    "screen-reader specialist: pictures have an alternative or are decoration":
        ["semantics", "imagesWithoutAlternatives"],
    "screen-reader specialist: dialogs have a heading and a way out": [
        "semantics",
        "incompleteDialogs",
    ],
    "voice-control user: every control answers to the words written on it": [
        "semantics",
        "unspokenLabels",
    ],
});

async function unnamed() {
    const NODES = await accessibilityTree();
    const MISSING = NODES.filter(
        ({ name, role }) => NAMED_ROLES.has(role) && name.trim() === "",
    );
    return await Promise.all(
        MISSING.map(({ backendId }) => markupOf(backendId)),
    );
}

async function indistinct() {
    const NODES = await accessibilityTree();
    const LABELS = NODES.filter(({ role }) => DISTINCT_ROLES.has(role)).map(
        ({ name, role }) => `${role} "${name}"`,
    );
    return LABELS.filter((label, index) => LABELS.indexOf(label) !== index);
}

appTest(
    "screen-reader specialist: every control, dialog, and picture has a name",
    async () => {
        assert.deepEqual(
            await reviewViews(unnamed, { views: [...VIEWS, MASS_EDIT] }),
            {},
        );
        await MASS_EDIT.open();
    },
);

appTest(
    "screen-reader specialist: no two controls of a view share a name",
    async () => {
        assert.deepEqual(await reviewViews(indistinct), {});
        await MASS_EDIT.open();
        const IN_MASS_EDIT = await indistinct();
        await MASS_EDIT.open();
        assert.deepEqual(IN_MASS_EDIT, []);
    },
);

appTest(
    "screen-reader specialist: each screen has one main heading and its own title",
    async () => {
        const TITLES = new Set();
        for (const SCREEN of SCREENS) {
            // oxlint-disable-next-line no-await-in-loop -- One browser shows one screen at a time.
            await showScreen(SCREEN);
            // oxlint-disable-next-line no-await-in-loop -- The screen must stay open.
            const HEADINGS = await check("semantics", "headings");
            assert.equal(
                HEADINGS.filter(({ level }) => level === 1).length,
                1,
                SCREEN,
            );
            // oxlint-disable-next-line no-await-in-loop -- The screen must stay open.
            TITLES.add(await inPage(() => document.title));
        }
        assert.equal(TITLES.size, SCREENS.length);
    },
);

appTest(
    "screen-reader specialist: the open settings section is announced as current",
    async () => {
        await showScreen("settings");
        const CURRENT = await inPage(() => {
            const TABS = [
                ...document.querySelectorAll(".settings-section-tab"),
            ];
            TABS.find((tab) => tab.textContent.trim() === "Experience").click();
            return TABS.filter((tab) => tab.ariaCurrent === "true").map((tab) =>
                tab.textContent.trim(),
            );
        });
        assert.deepEqual(CURRENT, ["Experience"]);
    },
);

appTest(
    "screen-reader specialist: a library search says how many books it found",
    async () => {
        await showScreen("books");
        const SAID = await inPage(async () => {
            const INPUT = document.querySelector(
                "#tab-books input[type=search]",
            );
            const SAY = async (text) => {
                INPUT.value = text;
                INPUT.dispatchEvent(new Event("input", { bubbles: true }));
                await new Promise((resolve) => setTimeout(resolve, 500));
                return document.querySelector("#booksResultStatus")
                    ?.textContent;
            };
            const RESULT = [await SAY("Ulysses"), await SAY("no such book")];
            await SAY("");
            return RESULT;
        });
        assert.deepEqual(SAID, ["1 book", "0 books"]);
    },
);

appTest(
    "screen-reader specialist: picking a book for today speaks each choice",
    async () => {
        await showScreen("today");
        const SPOKEN = await inPage(async () => {
            document.querySelector("#todayCarouselTrack > :last-child").click();
            const INPUT = document.querySelector("#todayAddBookQuery");
            const ACTIVE = () =>
                document.getElementById(
                    INPUT.getAttribute("aria-activedescendant"),
                );
            const FIRST = ACTIVE();
            INPUT.dispatchEvent(
                new KeyboardEvent("keydown", {
                    bubbles: true,
                    key: "ArrowDown",
                }),
            );
            return {
                first: FIRST?.textContent !== "" && FIRST?.role,
                isMoved: Boolean(ACTIVE()) && ACTIVE().id !== FIRST?.id,
                role: INPUT.role,
                selected: ACTIVE()?.ariaSelected,
            };
        });
        assert.deepEqual(SPOKEN, {
            first: "option",
            isMoved: true,
            role: "combobox",
            selected: "true",
        });
    },
);

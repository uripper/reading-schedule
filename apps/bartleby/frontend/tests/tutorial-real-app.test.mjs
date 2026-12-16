/** A reader follows the tour into the book form and can still see and use both. */
import assert from "node:assert/strict";

import {
    appTest,
    click,
    inPage,
    showScreen,
    startRealApp,
} from "./helpers/real-app.mjs";

const PHONE = { height: 844, width: 390 };
const BOOK_FIELDS = [
    "#bookSearchInput",
    "#bookTitleInput",
    "#bookFormAuthor",
    "#bookPagesTotalInput",
    "#bookPagesReadInput",
    "#bookMaxMinutesInput",
    "#bookDeadlineInput",
];

startRealApp();

/** Opens the book form on the tour's Add a book step. */
async function addBookDuringTour(size) {
    await showScreen("books", size);
    await click("#helpTutorialBtn");
    await click("#tutorialNextBtn");
    await click("#addBookBtn");
}

/** Whether a reader pressing on the middle of Next reaches it. */
async function canPressNext() {
    return await inPage(() => {
        const NEXT = document.getElementById("tutorialNextBtn");
        const BOX = NEXT.getBoundingClientRect();
        const HIT = document.elementFromPoint(
            BOX.left + BOX.width / 2,
            BOX.top + BOX.height / 2,
        );
        return HIT === NEXT && NEXT.closest("[inert]") === null;
    });
}

/** Whether the showing tour panel covers a field. */
async function isCovered(field) {
    return await inPage((selector) => {
        const DIALOG = document.getElementById("tutorialDialog");
        if (getComputedStyle(DIALOG).visibility === "hidden") {
            return false;
        }
        const PANEL = DIALOG.getBoundingClientRect();
        const INPUT = document.querySelector(selector).getBoundingClientRect();
        return (
            PANEL.left < INPUT.right &&
            INPUT.left < PANEL.right &&
            PANEL.top < INPUT.bottom &&
            INPUT.top < PANEL.bottom
        );
    }, field);
}

/** Fields the tour panel covers, while showing, as each one is filled in in turn. */
async function coveredFields(fields = BOOK_FIELDS) {
    if (fields.length === 0) {
        return [];
    }
    const [FIELD, ...LATER_FIELDS] = fields;
    await click(FIELD);
    const IS_COVERED = await isCovered(FIELD);
    const LATER = await coveredFields(LATER_FIELDS);
    return IS_COVERED ? [FIELD, ...LATER] : LATER;
}

for (const { size: SIZE, view: VIEW } of [
    { size: undefined, view: "desktop" },
    { size: PHONE, view: "phone" },
]) {
    appTest(
        `tour on ${VIEW}: Next can be pressed over the book form`,
        async () => {
            await addBookDuringTour(SIZE);
            assert.equal(await canPressNext(), true);
        },
    );

    appTest(
        `tour on ${VIEW}: the field being filled in is never hidden`,
        async () => {
            await addBookDuringTour(SIZE);
            assert.deepEqual(await coveredFields(), []);
        },
    );
}

appTest(
    "tour: closing the book form keeps the tour open and usable",
    async () => {
        await addBookDuringTour();
        await click("#cancelBookBtn");
        assert.equal(
            await inPage(() => document.getElementById("tutorialDialog").open),
            true,
        );
        assert.equal(await canPressNext(), true);
    },
);

appTest(
    "tour: a panel that stepped aside comes back once the field is left",
    async () => {
        await addBookDuringTour(PHONE);
        await coveredFields();
        await click("#bookTitleInput");
        assert.equal(
            await inPage(
                () =>
                    getComputedStyle(document.getElementById("tutorialDialog"))
                        .visibility,
            ),
            "visible",
        );
    },
);

appTest(
    "tour on phone: the tour stays in view beside a field with room for both",
    async () => {
        await addBookDuringTour(PHONE);
        await click("#bookPagesTotalInput");
        assert.equal(
            await inPage(() => {
                const DIALOG = document.getElementById("tutorialDialog");
                const PANEL = DIALOG.getBoundingClientRect();
                const FIELD = document
                    .getElementById("bookPagesTotalInput")
                    .getBoundingClientRect();
                const IS_CLEAR =
                    PANEL.bottom <= FIELD.top || FIELD.bottom <= PANEL.top;
                return (
                    getComputedStyle(DIALOG).visibility === "visible" &&
                    IS_CLEAR
                );
            }),
            true,
        );
    },
);

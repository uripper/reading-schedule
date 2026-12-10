/**
 * The tour on a phone, through the eyes of readers it has to work for:
 * Nell, who is easily lost and needs the way forward always in sight, and
 * Amara, who uses a screen reader.
 */
import assert from "node:assert/strict";

import {
    appTest,
    click,
    inPage,
    showScreen,
    startRealApp,
} from "./helpers/real-app.mjs";

const PHONES = [
    { height: 568, width: 320 },
    { height: 640, width: 360 },
    { height: 844, width: 390 },
];

startRealApp();

/** Opens the tour from Help on a phone. */
async function startTour(size) {
    await showScreen("today", size);
    await click("#helpTutorialBtn");
}

/** Runs `look` on every step of the tour, pressing Next between them. */
async function everyStep(look) {
    const RESULT = await look();
    await click("#tutorialNextBtn");
    const IS_OPEN = await inPage(
        () => document.getElementById("tutorialDialog").open,
    );
    return IS_OPEN ? [RESULT, ...(await everyStep(look))] : [RESULT];
}

/** Parts of the panel the reader cannot see or press, named with the step. */
function hiddenPanelParts() {
    const PARTS = {
        Back: "tutorialBackBtn",
        Next: "tutorialNextBtn",
        "Skip tour": "tutorialSkipBtn",
        "step count": "tutorialProgress",
        title: "tutorialTitle",
    };
    const HIDDEN = Object.entries(PARTS)
        .filter(([, id]) => {
            const PART = document.getElementById(id);
            const BOX = PART.getBoundingClientRect();
            const HIT = document.elementFromPoint(
                BOX.left + BOX.width / 2,
                BOX.top + BOX.height / 2,
            );
            return HIT === null || !PART.contains(HIT);
        })
        .map(([name]) => name);
    const TITLE = document.getElementById("tutorialTitle").textContent;
    return HIDDEN.map((name) => `${TITLE}: ${name}`);
}

/** The step's text, unless its first line is out of sight. */
function hiddenFirstLine() {
    const FIRST = document.querySelector("#tutorialBody > p");
    const BOX = FIRST.getBoundingClientRect();
    const HIT = document.elementFromPoint(BOX.left + 4, BOX.top + 4);
    if (HIT !== null && FIRST.contains(HIT)) {
        return [];
    }
    return [document.getElementById("tutorialTitle").textContent];
}

/** The step's title, unless at least three lines of its text, or all of it, show at once. */
function crampedText() {
    const BODY = document.getElementById("tutorialBody");
    const LINE_PX = Number.parseFloat(
        getComputedStyle(BODY.querySelector("p")).lineHeight,
    );
    const ROOM_PX = Math.min(BODY.scrollHeight, 3 * LINE_PX);
    if (BODY.clientHeight + 1 >= ROOM_PX) {
        return [];
    }
    return [
        `${document.getElementById("tutorialTitle").textContent}: ${BODY.clientHeight}px`,
    ];
}

/** The step's title, unless the start of its control is in sight and clear. */
function hiddenTarget() {
    const TARGET = document.querySelector(".is-tutorial-target");
    if (TARGET === null) {
        return [];
    }
    const BOX = TARGET.getBoundingClientRect();
    const HIT = document.elementFromPoint(
        BOX.left + BOX.width / 2,
        BOX.top + Math.min(BOX.height / 2, 24),
    );
    if (HIT !== null && TARGET.contains(HIT)) {
        return [];
    }
    return [document.getElementById("tutorialTitle").textContent];
}

for (const PHONE of PHONES) {
    const VIEW = `${PHONE.width}x${PHONE.height}`;

    appTest(
        `easily lost reader on ${VIEW}: every step keeps its title, step count, and buttons in sight`,
        async () => {
            await startTour(PHONE);
            const HIDDEN = (
                await everyStep(() => inPage(hiddenPanelParts))
            ).flat();
            assert.deepEqual(HIDDEN, []);
        },
    );

    appTest(
        `easily lost reader on ${VIEW}: every step opens at its first sentence`,
        async () => {
            await startTour(PHONE);
            const HIDDEN = (
                await everyStep(() => inPage(hiddenFirstLine))
            ).flat();
            assert.deepEqual(HIDDEN, []);
        },
    );

    appTest(
        `easily lost reader on ${VIEW}: every step shows at least three lines of its text at once`,
        async () => {
            await startTour(PHONE);
            const CRAMPED = (await everyStep(() => inPage(crampedText))).flat();
            assert.deepEqual(CRAMPED, []);
        },
    );

    appTest(
        `easily lost reader on ${VIEW}: every step's control is in sight and not under the tour`,
        async () => {
            await startTour(PHONE);
            const HIDDEN = (await everyStep(() => inPage(hiddenTarget))).flat();
            assert.deepEqual(HIDDEN, []);
        },
    );
}

/** Scrolls every container of the step's control as far down as it goes. */
function scrollTargetOutOfSight() {
    const TARGET = document.querySelector(".is-tutorial-target");
    for (
        let node = TARGET.parentElement;
        node !== null;
        node = node.parentElement
    ) {
        node.scrollTop = node.scrollHeight;
    }
    globalThis.scrollTo(0, document.documentElement.scrollHeight);
    const BOX = TARGET.getBoundingClientRect();
    return BOX.bottom <= 0 || BOX.top >= globalThis.innerHeight;
}

appTest(
    "easily lost reader: a step brings its control back into sight after scrolling away",
    async () => {
        await startTour(PHONES[1]);
        await click("#tutorialNextBtn");
        assert.equal(await inPage(scrollTargetOutOfSight), true);
        await click("#tutorialNextBtn");
        assert.deepEqual(await inPage(hiddenTarget), []);
    },
);

appTest(
    "screen-reader user: moving to another step says which step it is",
    async () => {
        await startTour(PHONES[1]);
        await click("#tutorialNextBtn");
        const SPOKEN = await inPage(() => {
            const TITLE = document.getElementById("tutorialTitle");
            const REGION = TITLE.closest("[aria-live]");
            return {
                atomic: REGION?.getAttribute("aria-atomic") ?? null,
                live: REGION?.getAttribute("aria-live") ?? null,
                text: REGION?.textContent.replaceAll(/\s+/gu, " ").trim(),
            };
        });
        assert.deepEqual(SPOKEN, {
            atomic: "true",
            live: "polite",
            text: "Add a book Step 2 of 13",
        });
    },
);

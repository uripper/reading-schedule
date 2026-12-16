/** The first-run tour walks a new reader through the app and can be skipped. */
import assert from "node:assert/strict";
import test from "node:test";

import { createTutorialTour } from "../dist/renderer/tutorial/tutorial-tour.js";

const STEPS = [
    {
        paragraphs: ["One"],
        place: { screen: "today" },
        targetId: null,
        title: "First",
    },
    {
        paragraphs: ["Two"],
        place: { screen: "books" },
        targetId: "addBookBtn",
        title: "Second",
    },
    {
        paragraphs: ["Three"],
        place: { screen: "today" },
        targetId: "helpBtn",
        title: "Third",
    },
];

function memoryStorage() {
    const VALUES = new Map();
    return {
        getItem: (key) => VALUES.get(key) ?? null,
        setItem: (key, value) => VALUES.set(key, value),
    };
}

function blockedStorage() {
    return {
        getItem: () => {
            throw new Error("storage blocked");
        },
        setItem: () => {
            throw new Error("storage blocked");
        },
    };
}

/** A tour whose screen records the step titles it shows. */
function tour(storage = memoryStorage()) {
    const SCREEN = { hidden: 0, shown: [] };
    const TOUR = createTutorialTour(STEPS, {
        hide: () => {
            SCREEN.hidden += 1;
        },
        show: (step, position) => {
            SCREEN.shown.push(
                `${step.title} ${position.number}/${position.total}`,
            );
        },
        storage: () => storage,
    });
    return { SCREEN, TOUR, storage };
}

test("a new reader sees the first step", () => {
    const { SCREEN, TOUR } = tour();
    TOUR.startIfNew();
    assert.deepEqual(SCREEN.shown, ["First 1/3"]);
});

test("Next and Back move between steps without leaving the tour", () => {
    const { SCREEN, TOUR } = tour();
    TOUR.startIfNew();
    TOUR.back();
    TOUR.next();
    TOUR.next();
    TOUR.back();
    assert.deepEqual(SCREEN.shown, [
        "First 1/3",
        "First 1/3",
        "Second 2/3",
        "Third 3/3",
        "Second 2/3",
    ]);
    assert.equal(SCREEN.hidden, 0);
});

test("Next on the last step closes the tour for good", () => {
    const { SCREEN, TOUR, storage } = tour();
    TOUR.startIfNew();
    TOUR.next();
    TOUR.next();
    TOUR.next();
    assert.equal(SCREEN.hidden, 1);
    const AGAIN = tour(storage);
    AGAIN.TOUR.startIfNew();
    assert.deepEqual(AGAIN.SCREEN.shown, []);
});

test("skipping closes the tour and it does not open on the next launch", () => {
    const { SCREEN, TOUR, storage } = tour();
    TOUR.startIfNew();
    TOUR.skip();
    assert.equal(SCREEN.hidden, 1);
    const AGAIN = tour(storage);
    AGAIN.TOUR.startIfNew();
    assert.deepEqual(AGAIN.SCREEN.shown, []);
});

test("Help replays the tour from the first step after it was skipped", () => {
    const { SCREEN, TOUR } = tour();
    TOUR.startIfNew();
    TOUR.next();
    TOUR.skip();
    TOUR.start();
    assert.deepEqual(SCREEN.shown, ["First 1/3", "Second 2/3", "First 1/3"]);
});

test("Next and Back do nothing while the tour is closed", () => {
    const { SCREEN, TOUR } = tour();
    TOUR.next();
    TOUR.back();
    TOUR.skip();
    assert.deepEqual(SCREEN.shown, []);
    assert.equal(SCREEN.hidden, 0);
});

test("blocked storage still shows the tour and lets the reader skip it", () => {
    const { SCREEN, TOUR } = tour(blockedStorage());
    TOUR.startIfNew();
    assert.doesNotThrow(() => {
        TOUR.skip();
    });
    assert.deepEqual(SCREEN.shown, ["First 1/3"]);
    assert.equal(SCREEN.hidden, 1);
});

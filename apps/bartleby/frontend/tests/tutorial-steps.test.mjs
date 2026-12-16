/** The tour covers the essentials and points only at controls the app has. */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import { TUTORIAL_STEPS } from "../dist/renderer/tutorial/tutorial-steps.js";

const SHELL = readFileSync(new URL("../index.html", import.meta.url), "utf8");

function stepText(step) {
    return [step.title, ...step.paragraphs].join(" ");
}

test("every highlighted control exists in the app", () => {
    for (const STEP of TUTORIAL_STEPS) {
        if (STEP.targetId === null) {
            continue;
        }
        assert.match(
            SHELL,
            new RegExp(`id="${STEP.targetId}"`, "u"),
            STEP.title,
        );
    }
});

test("the tour visits each screen a new reader needs", () => {
    const SCREENS = new Set(TUTORIAL_STEPS.map((step) => step.place.screen));
    for (const SCREEN of ["today", "books", "schedule", "stats", "settings"]) {
        assert.ok(SCREENS.has(SCREEN), `No step on ${SCREEN}`);
    }
});

test("the tour shows how to add a book and set reading preferences", () => {
    const TEXT = TUTORIAL_STEPS.map(stepText).join(" ");
    for (const PHRASE of [
        "Add book",
        "Priority",
        "Difficulty",
        "Deadline",
        "After Book",
        "Minutes per day",
        "Add days off",
        "Complete session",
    ]) {
        assert.ok(TEXT.includes(PHRASE), `Tour never mentions ${PHRASE}`);
    }
});

test("the last step says where to find the tour again", () => {
    const LAST = TUTORIAL_STEPS.at(-1);
    assert.equal(LAST.targetId, "helpBtn");
});

test("tour copy has no exclamation points or em dashes", () => {
    for (const STEP of TUTORIAL_STEPS) {
        assert.doesNotMatch(stepText(STEP), /[!—]/u, STEP.title);
    }
});

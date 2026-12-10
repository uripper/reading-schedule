/** The commuter: short sessions, quick progress updates, one thumb. */
import assert from "node:assert/strict";
import test from "node:test";

import { wordsPlannedForManualSession } from "../dist/renderer/app/calendar_interactions/calendar_interactions_manual_helpers.js";
import {
    finalizedPercentDraftText,
    normalizedPercentValue,
} from "../dist/renderer/app/today/today-progress-percent.js";
import { goalProgressPercent } from "../dist/renderer/app/today/today_goal.js";
import { withUpdatedProgress } from "../dist/renderer/books/progress.js";
import { libraryBook } from "./helpers/personas.mjs";

/** Settings as collected from the form, which has no per-difficulty speeds. */
const SETTINGS = { wpm_base: 250 };

function typedPercent(percentText) {
    return normalizedPercentValue({ currentPercent: 40, percentText });
}

test("commuter: a comma works as a decimal point", () => {
    assert.deepEqual(typedPercent("42,5"), { error: "", value: 42.5 });
});

test("commuter: leaving the field blank keeps the old progress", () => {
    assert.deepEqual(typedPercent(" "), { error: "", value: 40 });
});

test("commuter: overshooting stops at 100", () => {
    assert.equal(finalizedPercentDraftText("1000"), "100");
});

test("commuter: correcting progress downward is allowed", () => {
    const BOOK = libraryBook("a", { pages_read: 50, pages_total: 100 });
    const NEXT = withUpdatedProgress(BOOK, { pagesRead: 20 });

    assert.equal(NEXT.progress_percent, 20);
    assert.equal(NEXT.status, "in_progress");
});

test("commuter: the first page marks a book as started", () => {
    const BOOK = libraryBook("a", { pages_total: 100 });

    assert.equal(
        withUpdatedProgress(BOOK, { pagesRead: 1 }).status,
        "in_progress",
    );
});

test("commuter: extra minutes never push the goal past 100 percent", () => {
    assert.equal(goalProgressPercent(10, 5), 100);
    assert.equal(goalProgressPercent(2, 5), 40);
    assert.equal(goalProgressPercent(0, 0), 0);
});

// The planner slows reading by difficulty; a session added by hand must agree,
// or the rest of the book is planned as though it were nearly finished.
for (const [DIFFICULTY, WORDS] of [
    [1, 2500],
    [3, 2000],
    [6, 1250],
    [10, 250],
]) {
    test(`commuter: ten minutes at difficulty ${DIFFICULTY} is ${WORDS} words, as in the plan`, () => {
        assert.equal(
            wordsPlannedForManualSession({
                bookId: "a",
                difficulty: DIFFICULTY,
                minutes: 10,
                settings: SETTINGS,
            }),
            WORDS,
        );
    });
}

test("commuter: an unset reading speed matches the Settings default", () => {
    assert.equal(
        wordsPlannedForManualSession({
            bookId: "a",
            difficulty: 1,
            minutes: 10,
        }),
        2500,
    );
});

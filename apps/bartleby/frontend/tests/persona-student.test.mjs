/** The student: due dates, enormous textbooks, and finishing at the last moment. */
import assert from "node:assert/strict";
import test from "node:test";

import { normalizePlannerStartDate } from "../dist/renderer/app/plan_normalize.js";
import { matchesTitleFilter } from "../dist/renderer/books/controller_render_helpers.js";
import { toPayloadBook } from "../dist/renderer/books/model-payload.js";
import { withUpdatedProgress } from "../dist/renderer/books/progress.js";
import { sortBooks } from "../dist/renderer/books/sort.js";
import { libraryBook } from "./helpers/personas.mjs";

const PAPERS = [
    libraryBook("no date"),
    libraryBook("june", { deadline: "2026-06-01", pages_total: 50 }),
    libraryBook("may", { deadline: "2026-05-01", pages_total: 900 }),
];

function order(sortBy, sortDirection) {
    return sortBooks({ books: PAPERS, sortBy, sortDirection }).map(
        (book) => book.title,
    );
}

test("student: sorting by due date puts the most urgent first", () => {
    assert.deepEqual(order("deadline", "asc"), ["may", "june", "no date"]);
});

test("student: reversing the due date order still keeps undated books last", () => {
    assert.deepEqual(order("deadline", "desc"), ["june", "may", "no date"]);
});

test("student: the longest book leads, not the one with no length", () => {
    assert.deepEqual(order("pages_total", "desc"), ["may", "june", "no date"]);
});

test("student: a due date can be searched for", () => {
    assert.equal(matchesTitleFilter(PAPERS[2], "2026-05"), true);
});

test("student: one page left of a 5,000-page reference is not finished", () => {
    const BOOK = libraryBook("ref", { pages_read: 4999, pages_total: 5000 });

    assert.equal(BOOK.status, "in_progress");
    assert.ok(BOOK.progress_percent < 100);
});

test("student: updating to the second-last page does not finish it either", () => {
    const BOOK = libraryBook("ref", { pages_total: 5000 });
    const NEXT = withUpdatedProgress(BOOK, { pagesRead: 4999 });

    assert.equal(NEXT.status, "in_progress");
    assert.ok(NEXT.progress_percent < 100);
});

test("student: the last page does finish it", () => {
    const BOOK = libraryBook("ref", { pages_read: 4999, pages_total: 5000 });

    assert.equal(withUpdatedProgress(BOOK, { pagesRead: 5000 }).status, "read");
});

// The planner refuses a whole library when any one book has no words left.
for (const FIELDS of [
    { progress_percent: 99.9, words_total: 400 },
    { pages_read: 2999, pages_total: 3000, words_total: 1000 },
]) {
    test(`student: an almost finished book still has words to plan: ${JSON.stringify(FIELDS)}`, () => {
        const PAYLOAD = toPayloadBook(libraryBook("handout", FIELDS));

        assert.equal(PAYLOAD.status, "in_progress");
        assert.ok(PAYLOAD.remaining_words >= 1);
    });
}

test("student: a start date in the past means today", () => {
    assert.equal(
        normalizePlannerStartDate("2020-01-01", "2026-05-18"),
        "2026-05-18",
    );
});

test("student: term can start in the future", () => {
    assert.equal(
        normalizePlannerStartDate("2026-09-01", "2026-05-18"),
        "2026-09-01",
    );
});

/** Reading a book again keeps the days it was finished before. */
import assert from "node:assert/strict";
import test, { mock } from "node:test";

import { updatedProgressBook } from "../dist/renderer/books/controller-progress.js";
import { normalizeBook } from "../dist/renderer/books/model-normalize.js";
import { toPayloadBook } from "../dist/renderer/books/model-payload.js";
import { upsertBookById } from "../dist/renderer/books/save.js";
import { buildCompletedBookRowsByDate } from "../dist/renderer/calendar/finished_books.js";
import { buildStatsSnapshot } from "../dist/renderer/stats/model.js";
import { libraryBook } from "./helpers/personas.mjs";

const TODAY = "2026-11-20";
const MARCH = "2026-03-05";
const LAST_YEAR = "2025-06-01";
const MARCH_INDEX = 2;
const NOVEMBER_INDEX = 10;

test.beforeEach(() =>
    mock.timers.enable({ apis: ["Date"], now: new Date(`${TODAY}T12:00:00`) }),
);
test.afterEach(() => mock.timers.reset());

function readBook(finishedAt = MARCH) {
    return libraryBook("dune", {
        finished_at: finishedAt,
        pages_read: 300,
        pages_total: 300,
        status: "read",
    });
}

function page(book, pagesRead) {
    return updatedProgressBook(book, { pagesRead }, {});
}

function startedOver(finishedAt) {
    return page(readBook(finishedAt), 0);
}

function stats(book) {
    return buildStatsSnapshot({
        books: [book],
        lastResult: null,
        scheduleCompletions: {},
        sessions: [],
    });
}

test("starting a book over still counts the earlier finish", () => {
    const STATS = stats(startedOver());

    assert.equal(STATS.finishedThisYearCount, 1);
    assert.equal(STATS.monthlyFinishes[MARCH_INDEX], 1);
    assert.equal(STATS.statusBreakdown.read, 0);
});

test("finishing it again counts both times", () => {
    const STATS = stats(page(startedOver(), 300));

    assert.equal(STATS.finishedThisYearCount, 2);
    assert.equal(STATS.projectedFinishCount, 2);
    assert.equal(STATS.monthlyFinishes[MARCH_INDEX], 1);
    assert.equal(STATS.monthlyFinishes[NOVEMBER_INDEX], 1);
});

test("reading it many times keeps every finish once", () => {
    let book = startedOver(LAST_YEAR);
    for (const DAY of [MARCH, "2026-06-01", "2026-06-01"]) {
        book = page({ ...page(book, 300), finished_at: DAY }, 0);
    }

    assert.deepEqual(book.past_finishes, [LAST_YEAR, MARCH, "2026-06-01"]);
    assert.equal(stats(book).finishedThisYearCount, 2);
});

test("correcting a book marked read today is not a finish", () => {
    assert.equal(stats(startedOver(TODAY)).finishedThisYearCount, 0);
});

test("the earlier finish survives saving, loading, and editing", () => {
    const LOADED = normalizeBook(
        JSON.parse(JSON.stringify(toPayloadBook(startedOver()))),
    );
    const FORM = libraryBook("dune", { pages_total: 300, title: "Dune" });
    const [EDITED] = upsertBookById([LOADED], FORM);

    assert.deepEqual(EDITED.past_finishes, [MARCH]);
});

test("damaged saved finishes are ignored", () => {
    const BOOK = normalizeBook({
        ...startedOver(),
        past_finishes: [MARCH, 7, null, "soon"],
    });

    assert.deepEqual(BOOK.past_finishes, [MARCH]);
    assert.equal(
        normalizeBook({ ...BOOK, past_finishes: "x" }).past_finishes,
        undefined,
    );
});

test("the calendar still shows the day it was finished before", () => {
    const BOOK = page(startedOver(), 300);
    const ROWS = buildCompletedBookRowsByDate(
        [{ bookId: "dune", title: "dune" }],
        () => BOOK,
    );

    assert.deepEqual(Object.keys(ROWS).sort(), [MARCH, TODAY]);
});

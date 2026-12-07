/** The hoarder: tens of thousands of books and a plan that runs for decades. */
import assert from "node:assert/strict";
import test from "node:test";

import { mergeScheduleRows } from "../dist/renderer/app/schedule_preserve.js";
import { buildTodayScheduleSnapshot } from "../dist/renderer/app/today/today_schedule.js";
import { applyBulkBookUpdates } from "../dist/renderer/books/bulk-edit-updates.js";
import { uniqueCollections } from "../dist/renderer/books/collection.js";
import { matchesTitleFilter } from "../dist/renderer/books/controller_render_helpers.js";
import { finishDatesByBookId } from "../dist/renderer/books/finish-dates.js";
import {
    clearMissingBlockedBy,
    toPayloadBook,
} from "../dist/renderer/books/model-payload.js";
import { sortBooks } from "../dist/renderer/books/sort.js";
import { buildStatsSnapshot } from "../dist/renderer/stats/model.js";
import {
    assertQuick,
    dayFromToday,
    libraryBook,
    sessionRow,
} from "./helpers/personas.mjs";

const BOOK_COUNT = 20_000;
const DAY_COUNT = 10_000;
const ROWS_PER_DAY = 5;
const BOOKS = Array.from({ length: BOOK_COUNT }, (_, index) =>
    libraryBook(`book-${index}`, {
        author: `Author ${index % 700}`,
        collections: [`Collection ${index % 40}`],
        priority: 1 + (index % 5),
    }),
);

function decadesOfRows() {
    const ROWS = [];
    for (let day = 0; day < DAY_COUNT; day += 1) {
        const DATE = dayFromToday(day);
        for (let slot = 1; slot <= ROWS_PER_DAY; slot += 1) {
            const ID = `book-${(day * ROWS_PER_DAY + slot) % BOOK_COUNT}`;
            ROWS.push(sessionRow(ID, DATE, { session_index: slot }));
        }
    }
    return ROWS;
}

const ROWS = decadesOfRows();

test("hoarder: searching as you type keeps up", () => {
    const FOUND = assertQuick(() =>
        BOOKS.filter((book) => matchesTitleFilter(book, "book-1999 author")),
    );

    assert.equal(FOUND.length, 11);
});

for (const SORT_BY of ["title", "author", "priority", "estimated_finish"]) {
    test(`hoarder: sorting the whole library by ${SORT_BY} keeps up`, () => {
        const FINISH_DATES = finishDatesByBookId(ROWS);
        const SORTED = assertQuick(() =>
            sortBooks({
                books: BOOKS,
                finishDateByBookId: FINISH_DATES,
                sortBy: SORT_BY,
            }),
        );

        assert.equal(SORTED.length, BOOK_COUNT);
    });
}

test("hoarder: preparing the library for the planner keeps up", () => {
    const PAYLOAD = assertQuick(() =>
        clearMissingBlockedBy(BOOKS.map(toPayloadBook)),
    );

    assert.equal(PAYLOAD.length, BOOK_COUNT);
});

test("hoarder: one mass edit can change every book", () => {
    const IDS = BOOKS.map((book) => book.book_id);
    const EDITED = assertQuick(() =>
        applyBulkBookUpdates(BOOKS, IDS, { priority: 1 }),
    );

    assert.ok(EDITED.every((book) => book.priority === 1));
});

test("hoarder: listing collections keeps up", () => {
    assert.equal(assertQuick(() => uniqueCollections(BOOKS)).length, 40);
});

test("hoarder: applying a decades-long plan keeps up and loses nothing", () => {
    const MERGED = assertQuick(() => mergeScheduleRows({ nextRows: ROWS }));

    assert.equal(MERGED.length, ROWS.length);
});

test("hoarder: a decades-long plan arriving out of order is put in order", () => {
    const MERGED = assertQuick(() =>
        mergeScheduleRows({ nextRows: ROWS.toReversed() }),
    );

    assert.equal(MERGED[0].date, dayFromToday(0));
    assert.equal(MERGED.at(-1).date, dayFromToday(DAY_COUNT - 1));
});

test("hoarder: Today shows only today out of decades", () => {
    const TODAY = assertQuick(() =>
        buildTodayScheduleSnapshot({ schedule: ROWS }, {}, BOOKS),
    );

    assert.equal(TODAY.scheduledSessions, ROWS_PER_DAY);
});

test("hoarder: Stats over the whole library keep up", () => {
    const STATS = assertQuick(() =>
        buildStatsSnapshot({
            books: BOOKS,
            lastResult: { schedule: ROWS, summary: null },
            scheduleCompletions: {},
            sessions: [],
        }),
    );

    assert.equal(STATS.totalBooks, BOOK_COUNT);
});

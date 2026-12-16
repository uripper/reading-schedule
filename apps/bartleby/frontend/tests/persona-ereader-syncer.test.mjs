/** The e-reader syncer: reads on a Kobo and expects Bartleby to keep up. */
import assert from "node:assert/strict";
import test from "node:test";

import { prepareSyncImport } from "../dist/renderer/sync/import.js";
import {
    actionableSyncEntries,
    assessSyncProgress,
    syncReviewEntries,
} from "../dist/renderer/sync/model.js";
import { assertQuick, libraryBook } from "./helpers/personas.mjs";

const DEVICE_LIBRARY = 400;
const HOME_LIBRARY = 2000;

function reading(title, percentRead, fields = {}) {
    return {
        author: "",
        dateLastRead: "2026-02-01T12:00:00Z",
        percentRead,
        provider: "kobo",
        sourceId: title,
        title,
        ...fields,
    };
}

function importOne(book, record) {
    const [IMPORTED] = prepareSyncImport(
        [book],
        [{ bookId: book.book_id, record }],
    ).books;
    return IMPORTED;
}

for (const PERCENT of [99, 99.5, 99.9]) {
    test(`e-reader syncer: ${PERCENT} percent of a short book is not finished`, () => {
        const BOOK = libraryBook("Dune", { pages_total: 100 });
        const IMPORTED = importOne(BOOK, reading("Dune", PERCENT));

        assert.equal(IMPORTED.status, "in_progress");
        assert.equal(IMPORTED.finished_at, null);
    });
}

test("e-reader syncer: 100 percent finishes the book on the day it was read", () => {
    const BOOK = libraryBook("Dune", { pages_total: 100 });
    const IMPORTED = importOne(BOOK, reading("Dune", 100));

    assert.equal(IMPORTED.status, "read");
    assert.equal(IMPORTED.pages_read, 100);
    assert.equal(IMPORTED.finished_at, "2026-02-01");
});

test("e-reader syncer: syncing again asks nothing", () => {
    const RECORD = reading("Dune", 33.3);
    const IMPORTED = importOne(libraryBook("Dune", { pages_total: 7 }), RECORD);

    assert.deepEqual(
        actionableSyncEntries(syncReviewEntries([RECORD], [IMPORTED])),
        [],
    );
});

test("e-reader syncer: syncing an almost finished book again asks nothing", () => {
    const RECORD = reading("Dune", 99.9);
    const BOOK = libraryBook("Dune", { pages_total: 100 });

    assert.deepEqual(
        actionableSyncEntries(
            syncReviewEntries([RECORD], [importOne(BOOK, RECORD)]),
        ),
        [],
    );
});

test("e-reader syncer: going backward always asks first", () => {
    const BOOK = libraryBook("Dune", { progress_percent: 80 });

    assert.equal(assessSyncProgress(reading("Dune", 10), BOOK).kind, "review");
});

test("e-reader syncer: a device clock set in the future is refused", () => {
    const RECORD = reading("Dune", 10, {
        dateLastRead: "2999-01-01T00:00:00Z",
    });

    assert.equal(
        assessSyncProgress(RECORD, libraryBook("Dune")).kind,
        "blocked",
    );
});

test("e-reader syncer: accents and punctuation do not hide a match", () => {
    const [ENTRY] = syncReviewEntries(
        [reading("Les Misérables!", 10)],
        [libraryBook("Les Miserables")],
    );

    assert.equal(ENTRY.matchKind, "exact");
});

test("e-reader syncer: a different book by the same name asks first", () => {
    const [ENTRY] = syncReviewEntries(
        [reading("Twilight", 10, { author: "Stephenie Meyer" })],
        [libraryBook("Twilight", { author: "Elie Wiesel" })],
    );

    assert.equal(ENTRY.requiresMatchReview, true);
});

test("e-reader syncer: a full device against a large library keeps up", () => {
    const BOOKS = Array.from({ length: HOME_LIBRARY }, (_, index) =>
        libraryBook(`Tale number ${index}`),
    );
    const RECORDS = Array.from({ length: DEVICE_LIBRARY }, (_, index) =>
        reading(`Tale number ${index}`, 50),
    );
    const ENTRIES = assertQuick(() => syncReviewEntries(RECORDS, BOOKS));

    assert.ok(ENTRIES.every((entry) => entry.matchKind === "exact"));
});

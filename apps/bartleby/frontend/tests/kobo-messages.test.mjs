/** Kobo sync results say what happened and what to do next. */
import assert from "node:assert/strict";
import test from "node:test";
import { normalizeBook } from "../dist/renderer/books/model-normalize.js";
import {
    koboImportMessage,
    skippedRecordsMessage,
} from "../dist/renderer/sync/messages.js";
import { assessSyncProgress } from "../dist/renderer/sync/model.js";

test("import results count books and name any that were skipped", () => {
    assert.equal(
        koboImportMessage({ failed: [], imported: 1 }),
        "Updated 1 book from Kobo.",
    );
    assert.equal(
        koboImportMessage({ failed: ["Dune", "Emma"], imported: 2 }),
        "Updated 2 books from Kobo. Skipped books that changed, were removed, or were already up to date: Dune, Emma. Choose Check now to try again.",
    );
});

test("unreadable source books are counted", () => {
    assert.equal(
        skippedRecordsMessage(1, "Kobo"),
        "Skipped 1 Kobo book that couldn't be read.",
    );
    assert.equal(
        skippedRecordsMessage(3, "Kobo"),
        "Skipped 3 Kobo books that couldn't be read.",
    );
});

test("lower source progress warns that updating lowers Bartleby's", () => {
    const RECORD = {
        dateLastRead: "2026-02-02T12:00:00Z",
        percentRead: 20,
        provider: "kobo",
        sourceId: "kobo-1",
        title: "Dune",
    };
    const BOOK = normalizeBook({
        book_id: "dune",
        pages_total: 200,
        progress_percent: 60,
        title: "Dune",
    });

    assert.equal(
        assessSyncProgress(RECORD, BOOK).reason,
        "Kobo is behind Bartleby. Updating lowers your progress.",
    );
});

import assert from "node:assert/strict";
import test from "node:test";

import { normalizeBook } from "../dist/renderer/books/model-normalize.js";
import { percentLabel } from "../dist/renderer/books/presenters.js";
import { withUpdatedProgress } from "../dist/renderer/books/progress.js";
import {
    BOOK_STATUS_IN_PROGRESS,
    BOOK_STATUS_READ,
    BOOK_STATUS_TO_READ,
} from "../dist/renderer/books/status_catalog.js";

function book(overrides = {}) {
    return {
        book_id: "book-1",
        pages_read: 340,
        pages_total: 340,
        progress_percent: 100,
        status: BOOK_STATUS_READ,
        title: "Read Book",
        ...overrides,
    };
}

test("withUpdatedProgress demotes stale read status when progress drops below complete", () => {
    const UPDATED = withUpdatedProgress(book(), { pagesRead: 264 });

    assert.equal(UPDATED.status, BOOK_STATUS_IN_PROGRESS);
    assert.equal(UPDATED.pages_read, 264);
});

test("withUpdatedProgress demotes stale read status to to-read at zero progress", () => {
    const UPDATED = withUpdatedProgress(
        book({ pages_read: 0, pages_total: null, progress_percent: 100 }),
        { progressPercent: 0 },
    );

    assert.equal(UPDATED.status, BOOK_STATUS_TO_READ);
});

test("withUpdatedProgress promotes to-read when pages read are set", () => {
    const UPDATED = withUpdatedProgress(
        book({
            pages_read: 0,
            pages_total: 340,
            progress_percent: 0,
            status: BOOK_STATUS_TO_READ,
        }),
        { pagesRead: 17 },
    );

    assert.equal(UPDATED.status, BOOK_STATUS_IN_PROGRESS);
});

test("withUpdatedProgress promotes to-read when percent is set", () => {
    const UPDATED = withUpdatedProgress(
        book({
            pages_read: null,
            pages_total: null,
            progress_percent: 0,
            status: BOOK_STATUS_TO_READ,
        }),
        { progressPercent: 4 },
    );

    assert.equal(UPDATED.status, BOOK_STATUS_IN_PROGRESS);
});

test("a percentage keeps two decimals for a book with pages, now and after reloading", () => {
    const UPDATED = withUpdatedProgress(
        book({ pages_read: 10, pages_total: 100, status: "in_progress" }),
        { progressPercent: 33.456 },
    );

    for (const BOOK of [UPDATED, normalizeBook(UPDATED)]) {
        assert.equal(BOOK.progress_percent, 33.46);
        assert.equal(BOOK.pages_read, 33);
    }
});

test("entering the page a percentage fell on recalculates the percentage", () => {
    const UPDATED = withUpdatedProgress(
        book({ pages_read: 33, pages_total: 100, progress_percent: 33.46 }),
        { pagesRead: 33 },
    );

    assert.equal(UPDATED.progress_percent, 33);
});

test("a new page count recalculates the percentage from the page reached", () => {
    const CHANGED = normalizeBook(
        book({
            pages_read: 33,
            pages_total: 200,
            progress_percent: 33.46,
            status: "in_progress",
        }),
    );

    assert.equal(CHANGED.progress_percent, 16.5);
});

test("a library card shows both decimals of a percentage", () => {
    assert.equal(percentLabel(book({ progress_percent: 33.46 })), "33.46%");
    assert.equal(percentLabel(book({ progress_percent: 40 })), "40.0%");
});

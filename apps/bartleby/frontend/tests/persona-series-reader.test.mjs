/** The series reader: numbered volumes, After Book links, strict reading order. */
import assert from "node:assert/strict";
import test from "node:test";

import { idsOnLoops } from "../dist/renderer/books/blocker-graph.js";
import {
    clearMissingBlockedBy,
    toPayloadBook,
} from "../dist/renderer/books/model-payload.js";
import { sortBooks } from "../dist/renderer/books/sort.js";
import { syncReviewEntries } from "../dist/renderer/sync/model.js";
import { assertQuick, libraryBook } from "./helpers/personas.mjs";

const LONG_SERIES = 50_000;

function sortedTitles(titles, sortBy = "title") {
    const BOOKS = titles.map((title) => libraryBook(title));
    return sortBooks({ books: BOOKS, sortBy }).map((book) => book.title);
}

test("series reader: volume 2 comes before volume 10", () => {
    assert.deepEqual(sortedTitles(["Saga 10", "Saga 2", "Saga 1"]), [
        "Saga 1",
        "Saga 2",
        "Saga 10",
    ]);
});

test("series reader: volumes stay in order when another sort ties", () => {
    assert.deepEqual(sortedTitles(["Saga 10", "Saga 2"], "priority"), [
        "Saga 2",
        "Saga 10",
    ]);
});

test("series reader: shelves numbered by hand sort the same way", () => {
    const BOOKS = ["Shelf 10", "Shelf 9"].map((shelf) =>
        libraryBook(shelf, { shelf }),
    );

    assert.equal(
        sortBooks({ books: BOOKS, sortBy: "shelf" })[0].shelf,
        "Shelf 9",
    );
});

test("series reader: a leading The does not break the order", () => {
    assert.deepEqual(sortedTitles(["The Zoo", "Apple", "the Bear"]), [
        "Apple",
        "the Bear",
        "The Zoo",
    ]);
});

test("series reader: finishing book one frees book two", () => {
    // Read books are left out of the request, so the link has no target.
    const SEQUEL = toPayloadBook(libraryBook("two", { blocked_by: "one" }));

    assert.equal(clearMissingBlockedBy([SEQUEL])[0].blocked_by, null);
});

test("series reader: an unread book one still holds book two back", () => {
    const BOOKS = [
        toPayloadBook(libraryBook("one")),
        toPayloadBook(libraryBook("two", { blocked_by: "one" })),
    ];

    assert.equal(clearMissingBlockedBy(BOOKS)[1].blocked_by, "one");
});

test("series reader: an endless series is checked for loops at once", () => {
    const LINKS = new Map([["0", ""]]);
    for (let index = 1; index < LONG_SERIES; index += 1) {
        LINKS.set(String(index), String(index - 1));
    }
    assert.equal(assertQuick(() => idsOnLoops(LINKS)).size, 0);

    LINKS.set("0", String(LONG_SERIES - 1));
    assert.equal(assertQuick(() => idsOnLoops(LINKS)).size, LONG_SERIES);
});

test("series reader: syncing volume 2 never picks volume 1 on its own", () => {
    const [ENTRY] = syncReviewEntries(
        [
            {
                dateLastRead: "2026-02-01T12:00:00Z",
                percentRead: 10,
                provider: "kobo",
                sourceId: "v2",
                title: "Saga Volume 2",
            },
        ],
        [libraryBook("Saga Volume 1"), libraryBook("Saga Volume 3")],
    );

    assert.equal(ENTRY.requiresMatchReview, true);
});

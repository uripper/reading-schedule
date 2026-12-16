import assert from "node:assert/strict";
import test from "node:test";

import {
    assertNoNewBlockerCycle,
    blockedDescendantIds,
    booksAfterRemovingBook,
} from "../dist/renderer/books/blocker-lineage.js";

function book(bookId, blockedBy = null) {
    return {
        author: "",
        blocked_by: blockedBy,
        book_id: bookId,
        cover_local_path: "",
        cover_url: "",
        deadline: null,
        lookup_note: "",
        pages_read: null,
        pages_total: 100,
        progress_percent: 0,
        shelf: "",
        status: "to_read",
        title: bookId,
        words_total: null,
    };
}

function blockersById(books) {
    return Object.fromEntries(
        books.map((entry) => [entry.book_id, entry.blocked_by]),
    );
}

test("removing a middle blocker reconnects dependents to its blocker", () => {
    const BOOKS = [
        book("book-a"),
        book("book-b", "book-a"),
        book("book-c", "book-b"),
    ];
    const NEXT_BOOKS = booksAfterRemovingBook(BOOKS, "book-b");

    assert.deepEqual(blockersById(NEXT_BOOKS), {
        "book-a": null,
        "book-c": "book-a",
    });
});

test("removing the front blocker clears direct dependents", () => {
    const BOOKS = [
        book("book-a"),
        book("book-b", "book-a"),
        book("book-c", "book-b"),
    ];
    const NEXT_BOOKS = booksAfterRemovingBook(BOOKS, "book-a");

    assert.deepEqual(blockersById(NEXT_BOOKS), {
        "book-b": null,
        "book-c": "book-b",
    });
});

test("saving a link that closes a loop in the latest library is rejected", () => {
    // The picker offered "b" when "b" did not yet come after "a"; since then
    // another update made "b" come after "a", so the stale choice now loops.
    const BEFORE = [book("a"), book("b", "a")];
    const AFTER = [book("a", "b"), book("b", "a")];
    assert.throws(
        () => assertNoNewBlockerCycle(BEFORE, AFTER),
        /Choose another After Book/u,
    );
});

test("saving links without a loop, or unchanged links, is allowed", () => {
    const BEFORE = [book("a"), book("b"), book("c", "b")];
    assert.doesNotThrow(() =>
        assertNoNewBlockerCycle(BEFORE, [
            book("a", "c"),
            book("b"),
            book("c", "b"),
        ]),
    );
    const LOOPED = [book("x", "y"), book("y", "x")];
    assert.doesNotThrow(() => assertNoNewBlockerCycle(LOOPED, LOOPED));
});

const LONG_SERIES_LENGTH = 5000;
const RANDOM_LIBRARIES = 150;
const RANDOM_LIBRARY_MAX_BOOKS = 40;

function series(length) {
    return Array.from({ length }, (_, index) => {
        let blocker = null;
        if (index > 0) {
            blocker = `book-${index - 1}`;
        }
        return book(`book-${index}`, blocker);
    });
}

/** Follows one chain a link at a time and reports whether it reaches the target. */
function chainReaches(blockers, startId, targetId) {
    const SEEN = new Set();
    let current = startId;
    while (current !== "" && !SEEN.has(current)) {
        if (current === targetId) {
            return true;
        }
        SEEN.add(current);
        current = blockers.get(current) ?? "";
    }
    return false;
}

/** Walks every book's chain separately: the obvious, slow definition. */
function referenceDescendants(books, targetId) {
    const BLOCKERS = new Map(
        books.map((entry) => [entry.book_id, entry.blocked_by ?? ""]),
    );
    return [...BLOCKERS]
        .filter(
            ([ID, START]) =>
                ID !== targetId && chainReaches(BLOCKERS, START, targetId),
        )
        .map(([ID]) => ID);
}

function sortedIds(ids) {
    return [...ids].sort((left, right) => left.localeCompare(right));
}

function randomLibrary(random) {
    const COUNT = 1 + Math.floor(random() * RANDOM_LIBRARY_MAX_BOOKS);
    return Array.from({ length: COUNT }, (_, index) => {
        let blocker = null;
        if (random() < 0.8) {
            blocker = `book-${Math.floor(random() * COUNT)}`;
        }
        return book(`book-${index}`, blocker);
    });
}

function seededRandom(seed) {
    let state = seed;
    return () => {
        state = (state * 1103515245 + 12345) % 2147483648;
        return state / 2147483648;
    };
}

test("every later book in a long series is excluded as an After Book", () => {
    const BOOKS = series(LONG_SERIES_LENGTH);
    const DESCENDANTS = blockedDescendantIds(BOOKS, "book-0");

    assert.equal(DESCENDANTS.size, LONG_SERIES_LENGTH - 1);
    assert.equal(DESCENDANTS.has("book-0"), false);
    assert.equal(DESCENDANTS.has(`book-${LONG_SERIES_LENGTH - 1}`), true);
});

test("descendants match a link-by-link walk, including libraries with loops", () => {
    const RANDOM = seededRandom(11);
    for (let trial = 0; trial < RANDOM_LIBRARIES; trial += 1) {
        const BOOKS = randomLibrary(RANDOM);
        for (const TARGET of BOOKS) {
            assert.deepEqual(
                sortedIds(blockedDescendantIds(BOOKS, TARGET.book_id)),
                sortedIds(referenceDescendants(BOOKS, TARGET.book_id)),
            );
        }
    }
});

test("linking a whole series in one save is allowed", () => {
    const AFTER = series(LONG_SERIES_LENGTH);
    const BEFORE = AFTER.map((entry) => book(entry.book_id));

    assert.doesNotThrow(() => assertNoNewBlockerCycle(BEFORE, AFTER));
});

test("a bulk save that closes a loop names the first changed book on it", () => {
    const AFTER = series(LONG_SERIES_LENGTH);
    AFTER[0] = {
        ...book("book-0", `book-${LONG_SERIES_LENGTH - 1}`),
        title: "First",
    };
    const BEFORE = AFTER.map((entry) => book(entry.book_id));

    assert.throws(
        () => assertNoNewBlockerCycle(BEFORE, AFTER),
        /"First" can't come after a book that already comes after it/u,
    );
});

test("changed links off a loop are allowed even when the library has one", () => {
    const BEFORE = [
        book("loop-a", "loop-b"),
        book("loop-b", "loop-a"),
        book("free"),
    ];
    const AFTER = [...BEFORE.slice(0, 2), book("free", "loop-a")];

    assert.doesNotThrow(() => assertNoNewBlockerCycle(BEFORE, AFTER));
});

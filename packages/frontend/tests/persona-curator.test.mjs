/** The curator: a multilingual library, mass edits, and books read again. */
import assert from "node:assert/strict";
import test from "node:test";

import { applyBulkBookUpdates } from "../dist/renderer/books/bulk-edit-updates.js";
import { normalizeCollections } from "../dist/renderer/books/collection.js";
import { matchesTitleFilter } from "../dist/renderer/books/controller_render_helpers.js";
import { sortBooks } from "../dist/renderer/books/sort.js";
import { libraryBook } from "./helpers/personas.mjs";

function finds(title, query, fields = {}) {
    return matchesTitleFilter(libraryBook(title, fields), query);
}

function edited(book, updates) {
    return applyBulkBookUpdates([book], [book.book_id], updates)[0];
}

function readBook(fields = {}) {
    return libraryBook("a", {
        finished_at: "2020-05-05",
        pages_read: 300,
        pages_total: 300,
        progress_percent: 100,
        status: "read",
        ...fields,
    });
}

for (const [TITLE, QUERY] of [
    ["Wuthering Heights by Brontë", "bronte"],
    ["Bronte", "brontë"],
    ["Les Misérables", "miserables"],
    ["The Handmaid’s Tale", "handmaid's"],
    ["The Handmaid's Tale", "handmaid’s"],
    ["Преступление и наказание", "НАКАЗАНИЕ"],
    ["ノルウェイの森", "森"],
    ["  Spaced  ", "spaced"],
]) {
    test(`curator: searching ${QUERY} finds ${TITLE}`, () => {
        assert.equal(finds(TITLE, QUERY), true);
    });
}

test("curator: every word searched for must match something", () => {
    const FIELDS = { author: "Emily Brontë", shelf: "Classics" };

    assert.equal(finds("Wuthering Heights", "bronte classics", FIELDS), true);
    assert.equal(finds("Wuthering Heights", "bronte poetry", FIELDS), false);
});

test("curator: accents do not exile books to the end of the list", () => {
    const BOOKS = ["Zola", "Émile", "Darwin"].map((id) => libraryBook(id));

    assert.deepEqual(
        sortBooks({ books: BOOKS }).map((book) => book.title),
        ["Darwin", "Émile", "Zola"],
    );
});

test("curator: one collection typed three ways is one collection", () => {
    assert.deepEqual(normalizeCollections(["Poésie", "poesie", " POÉSIE "]), [
        "Poésie",
    ]);
});

for (const STATUS of ["to_read", "in_progress"]) {
    test(`curator: mass-editing read books to ${STATUS} starts them over`, () => {
        const AGAIN = edited(readBook(), { status: STATUS });

        assert.equal(AGAIN.status, STATUS);
        assert.equal(AGAIN.progress_percent, 0);
        assert.equal(AGAIN.pages_read, 0);
        assert.equal(AGAIN.finished_at, null);
    });
}

test("curator: a book tracked by percent can be started over too", () => {
    const BOOK = readBook({ pages_read: null, pages_total: null });

    assert.equal(edited(BOOK, { status: "to_read" }).status, "to_read");
});

test("curator: starting over at a given percent keeps that percent", () => {
    const BOOK = readBook({ pages_read: null, pages_total: null });
    const AGAIN = edited(BOOK, { progress_percent: 25, status: "in_progress" });

    assert.equal(AGAIN.progress_percent, 25);
});

test("curator: a half-read book set to In Progress keeps its place", () => {
    const BOOK = libraryBook("a", { pages_read: 50, pages_total: 100 });

    assert.equal(edited(BOOK, { status: "in_progress" }).pages_read, 50);
});

test("curator: dropping a book remembers how far it got", () => {
    const BOOK = libraryBook("a", { pages_read: 50, pages_total: 100 });
    const DROPPED = edited(BOOK, { status: "dropped" });

    assert.equal(DROPPED.status, "dropped");
    assert.equal(DROPPED.pages_read, 50);
});

test("curator: a mass edit never overwrites titles or covers", () => {
    const BOOK = libraryBook("a", { cover_url: "mine" });
    const NEXT = edited(BOOK, { cover_url: "x", priority: 1, title: "x" });

    assert.equal(NEXT.title, "a");
    assert.equal(NEXT.cover_url, "mine");
    assert.equal(NEXT.priority, 1);
});

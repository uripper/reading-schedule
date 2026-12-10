import assert from "node:assert/strict";
import test from "node:test";

import { withoutUntouchedSamples } from "../dist/renderer/app/placeholder-books.js";

const SAMPLE = {
    book_id: "sample-001",
    title: "Ulysses",
    author: "James Joyce",
    progress_percent: 0,
};

test("removes an untouched sample from a saved library", () => {
    const saved = {
        books: [{ ...SAMPLE }, { book_id: "mine", title: "Dune" }],
    };
    assert.deepEqual(withoutUntouchedSamples(saved, [SAMPLE]), {
        books: [saved.books[1]],
        removed: 1,
    });
});

test("keeps edited samples and samples with reading history", () => {
    const edited = { ...SAMPLE, progress_percent: 40 };
    const withSession = { ...SAMPLE };
    assert.deepEqual(
        withoutUntouchedSamples({ books: [edited] }, [SAMPLE]).removed,
        0,
    );
    assert.deepEqual(
        withoutUntouchedSamples(
            { books: [withSession], sessions: [{ book_id: SAMPLE.book_id }] },
            [SAMPLE],
        ).removed,
        0,
    );
});

test("keeps a sample used as another book's prerequisite", () => {
    const saved = {
        books: [{ ...SAMPLE }, { book_id: "mine", blocked_by: SAMPLE.book_id }],
    };
    assert.equal(withoutUntouchedSamples(saved, [SAMPLE]).removed, 0);
});

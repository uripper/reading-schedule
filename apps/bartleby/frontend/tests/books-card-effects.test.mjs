import assert from "node:assert/strict";
import test from "node:test";

import {
    cardClassNameForStatus,
    coverButtonForBook,
} from "../dist/renderer/books/card-node-shell.js";
import { createCover } from "../dist/renderer/books/cover-node.js";
import { takeImageShape } from "../dist/renderer/books/cover-shapes.js";
import { coverPoint } from "../dist/renderer/books/finished-cover-contours.js";
import {
    BOOK_STATUS_IN_PROGRESS,
    BOOK_STATUS_READ,
} from "../dist/renderer/books/status_catalog.js";
import { installFakeDom } from "./helpers/fake-dom.mjs";

test("cardClassNameForStatus marks read books", () => {
    assert.equal(
        cardClassNameForStatus(BOOK_STATUS_READ),
        "book-card item is-read-card",
    );
});

test("cardClassNameForStatus keeps non-read cards unstyled", () => {
    assert.equal(
        cardClassNameForStatus(BOOK_STATUS_IN_PROGRESS),
        "book-card item",
    );
});

test("coverPoint follows the pointer across a finished cover", () => {
    const RECT = { height: 100, left: 10, top: 20, width: 200 };
    assert.deepEqual(coverPoint(RECT, 110, 70), { x: "50%", y: "50%" });
    assert.deepEqual(coverPoint(RECT, -999, 999), { x: "0%", y: "100%" });
});

test("a book without an image wears its landscape", (t) => {
    const DOM = installFakeDom();
    t.after(() => DOM.restore());
    const OPTIONS = { loading: "lazy", src: "", title: "Ulysses" };
    const ARTWORK = {
        author: "James Joyce",
        pagesTotal: 783,
        title: "Ulysses",
    };
    const PLAIN = createCover(OPTIONS);
    const DRAWN = createCover({ ...OPTIONS, artwork: ARTWORK });
    const IMAGE = createCover({ ...OPTIONS, artwork: ARTWORK, src: "/c.svg" });
    assert.ok(PLAIN.querySelector("canvas"));
    assert.ok(DRAWN.querySelector("canvas"));
    assert.equal(DRAWN.querySelector(".cover-title").textContent, "Ulysses");
    assert.equal(IMAGE.querySelector("canvas"), null);
});

test("a cover without an image says that it can be added", (t) => {
    const DOM = installFakeDom();
    t.after(() => DOM.restore());
    const BOOK = { author: "James Joyce", book_id: "u", status: "to_read" };
    assert.equal(
        coverButtonForBook(BOOK, "Ulysses").getAttribute("aria-label"),
        "Ulysses. Click to add cover",
    );
});

test("a cover takes the shape of its image once the image has one", () => {
    const VALUES = new Map();
    const COVER = { style: { setProperty: (k, v) => VALUES.set(k, v) } };
    takeImageShape(COVER, { naturalHeight: 0, naturalWidth: 0 });
    assert.equal(VALUES.size, 0);
    takeImageShape(COVER, { naturalHeight: 400, naturalWidth: 300 });
    assert.equal(VALUES.get("--cover-ratio"), "0.75");
    assert.equal(VALUES.get("--cover-natural-width"), "300px");
});

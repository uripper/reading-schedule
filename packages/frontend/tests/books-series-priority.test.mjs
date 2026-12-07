/** Apply to all in series: one priority for every unread book in a chain. */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import { nextBooksAfterDialogSave } from "../dist/renderer/books/controller-save.js";
import { createBookSubmitPayload } from "../dist/renderer/books/dialog_submit.js";
import {
    bindSeriesPriority,
    syncSeriesPriority,
} from "../dist/renderer/books/series-priority.js";
import { createRefs } from "./helpers/books-dialog-submit.mjs";
import { installFakeDom } from "./helpers/fake-dom.mjs";
import { assertQuick, libraryBook } from "./helpers/personas.mjs";

const LONG_SERIES = 20_000;

const SAGA = [
    libraryBook("one", { status: "read" }),
    libraryBook("two", { blocked_by: "one" }),
    libraryBook("three", { blocked_by: "two" }),
    libraryBook("side", { blocked_by: "two" }),
    libraryBook("dropped", { blocked_by: "three", status: "dropped" }),
    libraryBook("last", { blocked_by: "dropped" }),
    libraryBook("other"),
];

function saved(books, book, applyPriorityToSeries = true) {
    const NEXT = nextBooksAfterDialogSave(books, {
        applyPriorityToSeries,
        applyScheduledDaysToShelf: false,
        book,
    });
    return NEXT.filter((entry) => entry.priority === 1).map(
        (entry) => entry.book_id,
    );
}

function urgent(id) {
    return { ...SAGA.find((book) => book.book_id === id), priority: 1 };
}

function button(context) {
    const DOM = installFakeDom();
    context.after(() => DOM.restore());
    const BUTTON = DOM.createElement("button");
    const FIELD = DOM.createElement("div");
    FIELD.append(BUTTON);
    BUTTON.setAttribute("aria-pressed", "false");
    const REFS = createRefs(null, {
        seriesPriorityBtn: BUTTON,
        seriesPriorityField: FIELD,
    });
    bindSeriesPriority(REFS);
    return { field: FIELD, node: BUTTON, refs: REFS };
}

test("every unread book before and after gets the priority", () => {
    assert.deepEqual(saved(SAGA, urgent("three")), [
        "two",
        "three",
        "side",
        "last",
    ]);
});

test("without the button only the edited book changes", () => {
    assert.deepEqual(saved(SAGA, urgent("three"), false), ["three"]);
});

test("a link added in the same save joins the series", () => {
    assert.deepEqual(
        saved(SAGA, { ...urgent("other"), blocked_by: "last" }).length,
        5,
    );
});

test("a very long series is updated without a pause", () => {
    const BOOKS = Array.from({ length: LONG_SERIES }, (_unused, index) =>
        libraryBook(`b${index}`, {
            blocked_by: index === 0 ? null : `b${index - 1}`,
        }),
    );

    assert.equal(
        assertQuick(() => saved(BOOKS, { ...BOOKS[9], priority: 1 })).length,
        LONG_SERIES,
    );
});

test("the button counts the unread books in the series", (context) => {
    const { field: FIELD, node: BUTTON, refs: REFS } = button(context);
    syncSeriesPriority(REFS, SAGA[1], SAGA);

    assert.equal(BUTTON.textContent, "Apply to all 4 in series");
    assert.equal(FIELD.hidden, false);
});

test("the button is hidden without a series to change", (context) => {
    const { field: FIELD, refs: REFS } = button(context);
    const PAIR = [SAGA[0], SAGA[1]];
    for (const [BOOK, BOOKS] of [
        [SAGA.at(-1), SAGA],
        [SAGA[1], PAIR],
        [null, SAGA],
    ]) {
        syncSeriesPriority(REFS, BOOK, BOOKS);

        assert.equal(FIELD.hidden, true);
    }
});

test("pressing the button takes effect only when the book is saved", (context) => {
    const { node: BUTTON, refs: REFS } = button(context);
    syncSeriesPriority(REFS, SAGA[1], SAGA);
    assert.equal(createBookSubmitPayload(REFS).applyPriorityToSeries, false);
    BUTTON.click();
    assert.equal(createBookSubmitPayload(REFS).applyPriorityToSeries, true);
    BUTTON.click();
    assert.equal(createBookSubmitPayload(REFS).applyPriorityToSeries, false);
});

test("opening another book releases the button", (context) => {
    const { node: BUTTON, refs: REFS } = button(context);
    BUTTON.click();
    syncSeriesPriority(REFS, SAGA[2], SAGA);

    assert.equal(BUTTON.getAttribute("aria-pressed"), "false");
});

test("the button sits with the priority choices in the book dialog", () => {
    const HTML = readFileSync(
        new URL("../index.html", import.meta.url),
        "utf8",
    );

    assert.ok(
        HTML.indexOf("bookPrioritySegments") <
            HTML.indexOf("bookSeriesPriorityBtn"),
    );
    assert.ok(
        HTML.indexOf("bookSeriesPriorityBtn") <
            HTML.indexOf("bookDifficultyInput"),
    );
});

/** Covers equal-percent row controls and live conflict refreshes. */
import assert from "node:assert/strict";
import test from "node:test";
import { normalizeBook } from "../dist/renderer/books/model-normalize.js";
import { matchSyncRecord } from "../dist/renderer/sync/matching.js";
import { bindSyncRowCollisions } from "../dist/renderer/sync/review-collisions.js";
import { createSyncReviewRow } from "../dist/renderer/sync/review-row.js";
import { installFakeDom } from "./helpers/fake-dom.mjs";

const RECORD = {
    dateLastRead: "2026-01-28T12:00:00Z",
    percentRead: 100,
    provider: "kobo",
    sourceId: "one",
    title: "Hamlet",
};
const BOOK = normalizeBook({
    book_id: "hamlet",
    finished_at: "2026-01-28",
    progress_percent: 100,
    title: "Hamlet",
});

function fakeOption(label, value) {
    const OPTION = document.createElement("option");
    OPTION.textContent = label;
    OPTION.value = value;
    return OPTION;
}

function setup(t) {
    const DOM = installFakeDom();
    const PREVIOUS = globalThis.Option;
    globalThis.Option = fakeOption;
    t.after(() => {
        globalThis.Option = PREVIOUS;
        DOM.restore();
    });
}

test("an equal-percent match is checked and remains selectable", (t) => {
    setup(t);
    const ROW = createSyncReviewRow(matchSyncRecord(RECORD, [BOOK]));
    assert.equal(ROW.element.querySelector("input").disabled, false);
    assert.equal(ROW.choice().length, 1);
    ROW.selectSafe(false);
    assert.equal(ROW.choice().length, 0);
    ROW.selectSafe(true);
    assert.equal(ROW.choice().length, 1);
});

test("returning from Add Book keeps the new match enabled and approved", (t) => {
    setup(t);
    const ROW = createSyncReviewRow(matchSyncRecord(RECORD, []), []);
    assert.equal(ROW.element.querySelector("input").disabled, true);
    ROW.setBook(BOOK);
    ROW.refresh();
    assert.equal(ROW.element.querySelector("select").value, BOOK.book_id);
    assert.equal(ROW.element.querySelector("input").disabled, false);
    assert.equal(ROW.choice()[0].bookId, BOOK.book_id);
});

test("a new book becomes searchable without changing another row's match", (t) => {
    setup(t);
    const ROW = createSyncReviewRow(matchSyncRecord(RECORD, [BOOK]));
    const NEW_BOOK = normalizeBook({ book_id: "new", title: "New book" });
    ROW.registerBook(NEW_BOOK);
    assert.equal(ROW.choice()[0].bookId, BOOK.book_id);
    const SEARCH = ROW.element
        .querySelectorAll("input")
        .find((input) => input.type === "search");
    SEARCH.value = "New book";
    SEARCH.dispatch("input");
    assert.ok(
        ROW.element
            .querySelectorAll(".menu-option-title")
            .some((title) => title.textContent === "New book"),
    );
    assert.equal(ROW.element.querySelector("select").value, BOOK.book_id);
});

test("live collision messages name the other record without duplicating progress text", (t) => {
    setup(t);
    const { first: FIRST, second: SECOND } = collisionRows();
    SECOND.setBook(BOOK);
    SECOND.setBook(BOOK);
    const REASON = FIRST.element.querySelector(".sync-row-reason");
    assert.ok(REASON.textContent.includes("Other"));
    assert.equal(REASON.textContent.includes("Bartleby:"), false);
    assert.equal(FIRST.element.querySelectorAll("dt").length, 2);
    SECOND.dismiss();
    SECOND.selectSafe(true);
    assert.equal(SECOND.choice().length, 0);
    assert.equal(REASON.textContent, "");
});

/** Creates two independent rows before manually assigning them to one library book. */
function collisionRows() {
    const OTHER_BOOK = normalizeBook({ book_id: "other", title: "Other" });
    const OTHER_RECORD = { ...RECORD, sourceId: "two", title: "Other" };
    const FIRST = createSyncReviewRow(matchSyncRecord(RECORD, [BOOK]), [
        BOOK,
        OTHER_BOOK,
    ]);
    const SECOND = createSyncReviewRow(
        matchSyncRecord(OTHER_RECORD, [OTHER_BOOK]),
        [BOOK, OTHER_BOOK],
    );
    bindSyncRowCollisions([FIRST, SECOND]);
    return { first: FIRST, second: SECOND };
}

test("approving a book keeps the source's progress in place of its own", (t) => {
    setup(t);
    const LOCAL = normalizeBook({
        book_id: "hamlet",
        progress_percent: 20,
        title: "Hamlet",
    });
    const ROW = createSyncReviewRow(
        matchSyncRecord({ ...RECORD, percentRead: 45 }, [LOCAL]),
    );
    const [BARTLEBY, SOURCE] = ROW.element.querySelectorAll(".sync-row-figure");
    assert.equal(BARTLEBY.querySelector("dt").textContent, "Bartleby");
    assert.ok(SOURCE.querySelector("dt").textContent.startsWith("Kobo"));
    assert.equal(BARTLEBY.querySelector("dd").textContent, "20%");
    assert.equal(SOURCE.querySelector("dd").textContent, "45%");
    const KEPT = () =>
        [BARTLEBY, SOURCE].map((node) => node.classList.contains("is-kept"));

    const CHECK = ROW.element.querySelector("input");
    CHECK.checked = true;
    CHECK.dispatch("change");
    assert.deepEqual(KEPT(), [false, true]);
    ROW.selectSafe(false);
    assert.deepEqual(KEPT(), [true, false]);
});

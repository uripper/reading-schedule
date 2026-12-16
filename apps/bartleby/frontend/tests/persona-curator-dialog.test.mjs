/** The curator reading a book again or nearing its end, in the book dialog. */
import assert from "node:assert/strict";
import test from "node:test";

import { bindBookDialogProgressSync } from "../dist/renderer/books/dialog_progress_sync.js";
import { createRefs } from "./helpers/books-dialog-submit.mjs";
import { installFakeDom } from "./helpers/fake-dom.mjs";

const NODE_IDS = [
    "bookProgressMeter",
    "bookPagesReadField",
    "bookProgressPagesBtn",
    "bookProgressPercentField",
    "bookProgressPercentBtn",
    "bookProgressValue",
];

function openDialog(context, values, formClass = "") {
    const DOM = installFakeDom();
    context.after(() => {
        DOM.restore();
    });
    const FORM = DOM.createElement("form");
    FORM.className = formClass;
    const REFS = createRefs(FORM);
    for (const [KEY, VALUE] of Object.entries(values)) {
        REFS[KEY] = DOM.createElement("input");
        REFS[KEY].value = VALUE;
    }
    REFS.finishedAtField = DOM.createElement("label");
    REFS.finishedAtInput = DOM.createElement("input");
    REFS.statusSelectInput = DOM.createElement("select");
    REFS.readAgainBtn = DOM.createElement("button");
    FORM.append(...NODE_IDS.map((id) => DOM.createElement("div", id)));
    DOM.document.body.append(FORM);
    bindBookDialogProgressSync(REFS);
    return REFS;
}

function choose(refs, status) {
    refs.statusSelectInput.value = status;
    refs.statusSelectInput.dispatch("change");
}

const FINISHED = {
    pagesReadInput: "300",
    pagesTotalInput: "300",
    progressInput: "100",
};

for (const STATUS of ["to_read", "in_progress"]) {
    test(`curator: changing a read book to ${STATUS} starts it over`, (t) => {
        const REFS = openDialog(t, FINISHED);
        choose(REFS, STATUS);

        assert.equal(REFS.progressInput.value, "0");
        assert.equal(REFS.pagesReadInput.value, "0");
    });
}

test("curator: Read Again puts a read book back in To Read from the start", (t) => {
    const REFS = openDialog(t, FINISHED);
    choose(REFS, "read");
    REFS.readAgainBtn.click();

    assert.equal(REFS.statusSelectInput.value, "to_read");
    assert.equal(REFS.progressInput.value, "0");
    assert.equal(REFS.pagesReadInput.value, "0");
    assert.equal(REFS.statusSelectInput.focusCalls, 1);
});

test("curator: Read Again starts over a read book with pages left", (t) => {
    const REFS = openDialog(t, {
        pagesReadInput: "290",
        pagesTotalInput: "300",
        progressInput: "96.7",
    });
    choose(REFS, "read");
    REFS.readAgainBtn.click();

    assert.equal(REFS.progressInput.value, "0");
    assert.equal(REFS.pagesReadInput.value, "0");
});

test("curator: Read Again is offered only for read books", (t) => {
    const REFS = openDialog(t, FINISHED);
    for (const STATUS of ["to_read", "in_progress", "dropped"]) {
        choose(REFS, STATUS);
        assert.equal(REFS.readAgainBtn.hidden, true);
    }
    choose(REFS, "read");

    assert.equal(REFS.readAgainBtn.hidden, false);
});

test("curator: dropping a finished book leaves its progress alone", (t) => {
    const REFS = openDialog(t, FINISHED);
    choose(REFS, "dropped");

    assert.equal(REFS.progressInput.value, "100");
});

test("curator: changing status midway keeps the place", (t) => {
    const REFS = openDialog(t, {
        pagesReadInput: "150",
        pagesTotalInput: "300",
        progressInput: "50",
    });
    choose(REFS, "in_progress");

    assert.equal(REFS.pagesReadInput.value, "150");
});

test("curator: typing 99.9 percent leaves a page to read", (t) => {
    const REFS = openDialog(t, { ...FINISHED, progressInput: "99.9" });
    REFS.progressInput.dispatch("input");

    assert.equal(REFS.pagesReadInput.value, "299");
});

test("curator: typing the second-last page shows less than 100 percent", (t) => {
    const REFS = openDialog(t, {
        pagesReadInput: "4999",
        pagesTotalInput: "5000",
        progressInput: "",
    });
    REFS.pagesReadInput.dispatch("input");

    assert.equal(REFS.progressInput.value, "99.98");
});

test("curator: a percentage keeps two decimals", (t) => {
    const REFS = openDialog(t, {
        pagesReadInput: "100",
        pagesTotalInput: "300",
        progressInput: "",
    });
    REFS.progressInput.value = "33.33";
    REFS.progressInput.dispatch("input");
    assert.equal(REFS.progressInput.value, "33.33");
    assert.equal(REFS.pagesReadInput.value, "100");
});

test("curator: a percentage being typed is left as written", (t) => {
    const REFS = openDialog(t, { ...FINISHED, progressInput: "33.0" });
    REFS.progressInput.dispatch("input");

    assert.equal(REFS.progressInput.value, "33.0");
});

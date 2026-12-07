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

    assert.equal(REFS.progressInput.value, "99.9");
});

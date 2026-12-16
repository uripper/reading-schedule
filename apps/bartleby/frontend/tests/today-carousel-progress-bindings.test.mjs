import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import { bindTodayProgressInputs } from "../dist/renderer/app/today/today_carousel_progress_bindings.js";
import { resetTodayCarouselUiState } from "../dist/renderer/app/today/today_carousel_state.js";

const INDEX_HTML = readFileSync(
    new URL("../index.html", import.meta.url),
    "utf8",
);

function fakeInputElement() {
    this.disabled = false;
    this.hidden = false;
    this.max = "";
    this.onchange = null;
    this.onblur = null;
    this.oninput = null;
    this.placeholder = "";
    this.value = "";
}

fakeInputElement.prototype.removeAttribute = function (name) {
    if (name === "max") {
        this.max = "";
    }
};

function fakeTodayInputsDocument(fixtures) {
    const ELEMENTS = {
        todayAfterSessionGain: fixtures.gain,
        todayAfterSessionValue: fixtures.estimate,
        todayPagesField: fixtures.pagesField,
        todayPagesInput: fixtures.pagesInput,
        todayPercentField: fixtures.percentField,
        todayPercentInput: fixtures.percentInput,
        todayProgressIndicator: fixtures.ruler,
        todayProgressUnit: fixtures.unit,
        todayRulerPercentText: fixtures.caption,
    };
    return {
        getElementById(id) {
            return ELEMENTS[id] ?? null;
        },
    };
}

function restoreGlobalValue(key, value) {
    if (value === undefined) {
        delete globalThis[key];
        return;
    }
    globalThis[key] = value;
}

function progressInputFixtures() {
    return {
        caption: new fakeInputElement(),
        estimate: new fakeInputElement(),
        gain: new fakeInputElement(),
        pagesField: new fakeInputElement(),
        pagesInput: new fakeInputElement(),
        percentField: new fakeInputElement(),
        percentInput: new fakeInputElement(),
        ruler: new fakeInputElement(),
        unit: new fakeInputElement(),
    };
}

function restoreTodayProgressGlobals(originalDocument, originalHtmlElement) {
    restoreGlobalValue("HTMLElement", originalHtmlElement);
    restoreGlobalValue("document", originalDocument);
}

function installTodayProgressGlobals(fixtures) {
    globalThis.HTMLElement = fakeInputElement;
    globalThis.document = fakeTodayInputsDocument(fixtures);
}

function bindTodayProgressFixtures(options) {
    resetTodayCarouselUiState();
    bindTodayProgressInputs({
        afterPagesRead: options.pagesTotal && 130,
        afterPercent: 39.6,
        pagesRead: 120,
        pagesTotal: options.pagesTotal,
        progressPercent: 36.6,
        row: { rowKey: "row-1" },
    });
}

function bindTodayProgressInputFixtures(options, work) {
    const ORIGINAL_DOCUMENT = globalThis.document;
    const ORIGINAL_HTML_ELEMENT = globalThis.HTMLElement;
    const FIXTURES = progressInputFixtures();
    installTodayProgressGlobals(FIXTURES);
    try {
        bindTodayProgressFixtures(options);
        work(FIXTURES);
    } finally {
        resetTodayCarouselUiState();
        restoreTodayProgressGlobals(ORIGINAL_DOCUMENT, ORIGINAL_HTML_ELEMENT);
    }
}

test("bindTodayProgressInputs opens with empty values and placeholder hints", () => {
    bindTodayProgressInputFixtures(
        { pagesTotal: 328 },
        ({ pagesInput, percentInput }) => {
            assert.equal(pagesInput.value, "");
            assert.equal(pagesInput.placeholder, "120");
            assert.equal(percentInput.value, "");
            assert.equal(percentInput.placeholder, "36.6");
        },
    );
});

test("bindTodayProgressInputs updates reciprocal placeholder hints while typing", () => {
    bindTodayProgressInputFixtures(
        { pagesTotal: 328 },
        ({ pagesInput, percentInput }) => {
            percentInput.value = "25";
            percentInput.oninput();
            assert.equal(pagesInput.placeholder, "82");
            pagesInput.value = "164";
            pagesInput.oninput();
            assert.equal(percentInput.placeholder, "50");
        },
    );
});

test("bindTodayProgressInputs clamps oversize page and percent values while typing", () => {
    bindTodayProgressInputFixtures(
        { pagesTotal: 336 },
        ({ pagesInput, percentInput }) => {
            pagesInput.value = "99999999";
            pagesInput.oninput();
            assert.equal(pagesInput.value, "336");
            assert.equal(percentInput.placeholder, "100");
            percentInput.value = "999999";
            percentInput.oninput();
            assert.equal(percentInput.value, "100");
            assert.equal(pagesInput.placeholder, "336");
        },
    );
});

test("bindTodayProgressInputs preserves a trailing decimal and finalizes on blur", () => {
    bindTodayProgressInputFixtures({ pagesTotal: 336 }, ({ percentInput }) => {
        percentInput.value = "9,";
        percentInput.oninput();
        assert.equal(percentInput.value, "9.");

        percentInput.value = "9.95";
        percentInput.oninput();
        assert.equal(percentInput.value, "9.95");
        percentInput.onblur();
        assert.equal(percentInput.value, "9.95");
    });
});

test("typing in one progress field replaces what was typed in the other", () => {
    bindTodayProgressInputFixtures(
        { pagesTotal: 328 },
        ({ pagesInput, percentInput }) => {
            pagesInput.value = "164";
            pagesInput.oninput();
            percentInput.value = "25";
            percentInput.oninput();
            assert.equal(pagesInput.value, "");
            assert.equal(pagesInput.placeholder, "82");

            pagesInput.value = "164";
            pagesInput.oninput();
            assert.equal(percentInput.value, "");
            percentInput.onblur();
            assert.equal(pagesInput.value, "164");
        },
    );
});

test("the ruler follows progress as it is typed", () => {
    bindTodayProgressInputFixtures(
        { pagesTotal: 328 },
        ({ caption, pagesInput, ruler }) => {
            assert.equal(ruler.value, 36.6);
            assert.equal(caption.textContent, "36.6% reached");
            pagesInput.value = "164";
            pagesInput.oninput();
            assert.equal(ruler.value, 50);
            assert.equal(caption.textContent, "50% reached");
        },
    );
});

test("Today progress markup exposes decimal help", () => {
    assert.match(INDEX_HTML, /pattern="\[0-9\]\*\(\[\.,\]\[0-9\]\*\)\?"/u);
    assert.match(INDEX_HTML, /aria-describedby="todayPercentInputHint"/u);
});

test("choosing % reached swaps the page field for the percentage field", () => {
    bindTodayProgressInputFixtures(
        { pagesTotal: 328 },
        ({ pagesField, percentField, unit }) => {
            assert.equal(unit.value, "pages");
            assert.equal(pagesField.hidden, false);
            assert.equal(percentField.hidden, true);

            unit.value = "percent";
            unit.onchange();
            assert.equal(pagesField.hidden, true);
            assert.equal(percentField.hidden, false);
        },
    );
});

test("the chosen unit stays when Today is drawn again", () => {
    bindTodayProgressInputFixtures(
        { pagesTotal: 328 },
        ({ percentField, unit }) => {
            unit.value = "percent";
            unit.onchange();
            bindTodayProgressInputs({
                afterPagesRead: 2,
                afterPercent: 2,
                pagesRead: 1,
                pagesTotal: 100,
                progressPercent: 1,
                row: { rowKey: "row-2" },
            });
            assert.equal(unit.value, "percent");
            assert.equal(percentField.hidden, false);
        },
    );
});

test("a book without a page count starts in percent", () => {
    bindTodayProgressInputFixtures({ pagesTotal: null }, ({ unit }) => {
        assert.equal(unit.value, "percent");
    });
});

test("the session estimate follows the chosen unit", () => {
    bindTodayProgressInputFixtures(
        { pagesTotal: 328 },
        ({ estimate, gain, unit }) => {
            assert.equal(estimate.textContent, "130");
            assert.equal(gain.textContent, "+10 pages");

            unit.value = "percent";
            unit.onchange();
            assert.equal(estimate.textContent, "39.6%");
            assert.equal(gain.textContent, "+3%");
        },
    );
});

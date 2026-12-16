import assert from "node:assert/strict";
import test from "node:test";
import {
    afterSessionSummary,
    projectedPercent,
} from "../dist/renderer/app/today/today-after-session.js";
import { setLogButtonState } from "../dist/renderer/app/today/today_carousel_panel.js";

function mockElement() {
    const CALLS = [];
    const ATTRIBUTES = [];
    return {
        attributes: ATTRIBUTES,
        classList: {
            calls: CALLS,
            toggle(className, enabled) {
                CALLS.push([className, enabled]);
            },
        },
        setAttribute(name, value) {
            ATTRIBUTES.push([name, value]);
        },
        textContent: "",
    };
}

function withMockDom(elements, action) {
    const PREVIOUS_DOCUMENT = globalThis.document;
    const PREVIOUS_HTML_ELEMENT = globalThis.HTMLElement;
    globalThis.HTMLElement = Object;
    globalThis.document = {
        getElementById(id) {
            return elements[id] ?? null;
        },
    };
    try {
        action();
    } finally {
        globalThis.document = PREVIOUS_DOCUMENT;
        globalThis.HTMLElement = PREVIOUS_HTML_ELEMENT;
    }
}

function estimate(overrides = {}) {
    return {
        afterPagesRead: 583,
        afterPercent: 18.5,
        pagesRead: 567,
        pagesTotal: 3149,
        progressPercent: 18,
        ...overrides,
    };
}

test("the session estimate gives the page reached and the pages gained", () => {
    assert.deepEqual(afterSessionSummary(estimate(), "pages"), {
        gain: "+16 pages",
        value: "583",
    });
    assert.equal(
        afterSessionSummary(estimate({ afterPagesRead: 568 }), "pages").gain,
        "+1 page",
    );
});

test("a session that gains nothing shows no gain", () => {
    assert.equal(
        afterSessionSummary(estimate({ afterPagesRead: 567 }), "pages").gain,
        "",
    );
});

test("a book without pages is estimated in percent", () => {
    assert.deepEqual(
        afterSessionSummary(
            estimate({
                afterPagesRead: null,
                afterPercent: 12.34,
                pagesRead: null,
                progressPercent: 10,
            }),
            "pages",
        ),
        { gain: "+2.3%", value: "12.3%" },
    );
});

test("the session estimate is in percent when percent is chosen", () => {
    assert.deepEqual(afterSessionSummary(estimate(), "percent"), {
        gain: "+0.5%",
        value: "18.5%",
    });
});

test("the ruler marks the estimate only when it lies ahead", () => {
    assert.equal(projectedPercent(estimate()), 18.5);
    assert.equal(projectedPercent(estimate({ afterPercent: 140 })), 100);
    assert.equal(projectedPercent(estimate({ afterPercent: 18 })), null);
});

test("setLogButtonState updates a tiny mocked DOM", () => {
    const BUTTON = mockElement();
    const PANEL = mockElement();
    withMockDom({ todayFocusPanel: PANEL, todayLogSessionBtn: BUTTON }, () => {
        setLogButtonState(true);
        assert.equal(BUTTON.textContent, "Reopen session");
        assert.deepEqual(BUTTON.attributes, [["aria-pressed", "true"]]);
        assert.deepEqual(BUTTON.classList.calls, [["is-complete", true]]);
        assert.deepEqual(PANEL.classList.calls, [["is-complete", true]]);
    });
});

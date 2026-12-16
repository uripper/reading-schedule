/** Completing a session opens a popup asking for the page reached, once. */
import assert from "node:assert/strict";
import test from "node:test";

import { configureAppCalendarInteractions } from "../dist/renderer/app/calendar_interactions/calendar-interactions.js";
import { askPageReached } from "../dist/renderer/app/calendar_interactions/page-reached-prompt.js";
import { installFakeDom } from "./helpers/fake-dom.mjs";
import { dayFromToday, libraryBook, sessionRow } from "./helpers/personas.mjs";

const TODAY = dayFromToday(0);
const NOOP = () => undefined;
const NOW = new Date().toISOString();

function dom(context) {
    const DOM = installFakeDom();
    context.after(() => DOM.restore());
    const BODY = DOM.document.body;
    BODY.removeChild = (node) => {
        BODY.children = BODY.children.filter((child) => child !== node);
    };
    return BODY;
}

/** Calendar handlers using the real popup, recording what they save and say. */
function calendar(book) {
    const SEEN = { saved: [], statuses: [] };
    const HANDLERS = configureAppCalendarInteractions({
        applyStateMutation: NOOP,
        askPageReached,
        configureCalendarInteractions: NOOP,
        getBookById: () => book,
        queuePersist: NOOP,
        setStatus: (message) => SEEN.statuses.push(message),
        state: { scheduleCompletions: {} },
        updateBookProgress: (_id, updates) => {
            if (Object.keys(updates).length > 0) {
                SEEN.saved.push(updates);
            }
            return book;
        },
    });
    return { HANDLERS, SEEN };
}

/** Completes a session; `CLOSED` resolves once the popup is gone. */
function complete(fields = {}, payload = {}) {
    const { HANDLERS, SEEN } = calendar(
        libraryBook("dune", { pages_total: 300, ...fields }),
    );
    HANDLERS.onSessionCompletionChanged({
        completed: true,
        row: sessionRow("dune", TODAY),
        sessionKey: `${TODAY}|1|dune`,
        ...payload,
    });
    const CLOSED = async () => {
        await new Promise(setImmediate);
    };
    return { CLOSED, SAVED: SEEN.saved, STATUSES: SEEN.statuses };
}

const popup = (body) => body.querySelector(".action-confirm-dialog");
const field = (body) => popup(body).querySelector("input");
const unit = (body) => popup(body).querySelector("select");
const choose = (body, value) => {
    unit(body).value = value;
    unit(body).dispatch("change");
};
const save = (body) => popup(body).querySelector(".action-confirm-accept");
const skip = (body) => popup(body).querySelector(".action-confirm-cancel");

test("completing a session opens a popup with the page field focused", (context) => {
    const BODY = dom(context);
    complete();

    assert.equal(
        popup(BODY).querySelector(".dialog-title").textContent,
        "How far did you get?",
    );
    assert.equal(field(BODY).focusCalls, 1);
    assert.equal(field(BODY).value, "");
});

test("a page past the end is reported against Page reached", (context) => {
    const BODY = dom(context);
    complete();

    field(BODY).value = "400";
    save(BODY).click();
    assert.equal(
        popup(BODY).querySelector(".action-confirm-warning").textContent,
        "Page reached cannot be more than the book's total pages.",
    );
});

test("saving records the page and closes the popup", async (context) => {
    const BODY = dom(context);
    const { CLOSED, SAVED } = complete();
    field(BODY).value = "55";
    save(BODY).click();
    await CLOSED();

    assert.equal(popup(BODY), null);
    assert.equal(SAVED.length, 1);
    assert.equal(SAVED[0].pagesRead, 55);
});

test("Enter saves the page", async (context) => {
    const BODY = dom(context);
    const { CLOSED, SAVED } = complete();
    field(BODY).value = "55";
    field(BODY).dispatch("keydown", { key: "Enter" });
    await CLOSED();

    assert.equal(SAVED[0].pagesRead, 55);
});

test("re-entering the current page also closes the popup", async (context) => {
    const BODY = dom(context);
    const { CLOSED } = complete({ pages_read: 162 });
    field(BODY).value = "162";
    save(BODY).click();
    await CLOSED();

    assert.equal(popup(BODY), null);
});

test("skipping closes the popup and changes nothing", async (context) => {
    const BODY = dom(context);
    const { CLOSED, SAVED, STATUSES } = complete();
    skip(BODY).click();
    await CLOSED();

    assert.equal(popup(BODY), null);
    assert.deepEqual(SAVED, []);
    assert.doesNotMatch(STATUSES.join(" "), /page/iu);
});

for (const BAD of ["", "301", "-1", "abc"]) {
    test(`"${BAD}" is refused in the popup`, (context) => {
        const BODY = dom(context);
        const { SAVED } = complete();
        field(BODY).value = BAD;
        save(BODY).click();

        assert.notEqual(popup(BODY), null);
        assert.notEqual(
            popup(BODY).querySelector(".action-confirm-warning").textContent,
            "",
        );
        assert.deepEqual(SAVED, []);
    });
}

test("a book without a page count asks for a percentage", async (context) => {
    const BODY = dom(context);
    const { CLOSED, SAVED } = complete({ pages_total: null });
    field(BODY).value = "40.5";
    save(BODY).click();
    await CLOSED();

    assert.equal(SAVED[0].progressPercent, 40.5);
});

test("choosing % reached records a percentage for a book with a page count", async (context) => {
    const BODY = dom(context);
    const { CLOSED, SAVED } = complete();
    choose(BODY, "percent");
    field(BODY).value = "33.335";
    save(BODY).click();
    await CLOSED();

    assert.equal(SAVED[0].progressPercent, 33.34);
    assert.equal(SAVED[0].pagesRead, undefined);
});

test("the popup starts on the page and offers the percentage in a dropdown", (context) => {
    const BODY = dom(context);
    complete();

    assert.equal(unit(BODY).value, "pages");
    assert.deepEqual(
        unit(BODY).children.map((option) => option.textContent),
        ["Page reached (of 300)", "% reached"],
    );
    assert.equal(field(BODY).getAttribute("aria-label"), "Page reached");
    choose(BODY, "percent");
    assert.equal(field(BODY).getAttribute("aria-label"), "% reached");
});

test("switching units keeps the number and clears the old problem", (context) => {
    const BODY = dom(context);
    complete();
    field(BODY).value = "400";
    save(BODY).click();
    choose(BODY, "percent");

    assert.equal(field(BODY).value, "400");
    assert.equal(
        popup(BODY).querySelector(".action-confirm-warning").hidden,
        true,
    );
    save(BODY).click();
    assert.equal(
        popup(BODY).querySelector(".action-confirm-warning").textContent,
        "% reached must be between 0 and 100.",
    );
});

test("a book without a page count offers no unit to choose", (context) => {
    const BODY = dom(context);
    complete({ pages_total: null });

    assert.equal(unit(BODY), null);
});

const QUIET = [
    {
        fields: { progress_updated_at: NOW },
        when: "a page was already entered today",
    },
    { fields: { status: "read" }, when: "the book is finished" },
    { payload: { completed: false }, when: "the session is reopened" },
    {
        payload: { row: sessionRow("dune", dayFromToday(-2)) },
        when: "the session is on another day",
    },
];
for (const CASE of QUIET) {
    test(`no popup when ${CASE.when}`, (context) => {
        const BODY = dom(context);
        complete(CASE.fields, CASE.payload);

        assert.equal(popup(BODY), null);
    });
}

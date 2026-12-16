/** Exercises the compact Schedule card editors and completion independently. */
import assert from "node:assert/strict";
import test from "node:test";

import { configureAppCalendarInteractions } from "../dist/renderer/app/calendar_interactions/calendar-interactions.js";
import { withUpdatedProgress } from "../dist/renderer/books/progress.js";
import { dayNotesBlock } from "../dist/renderer/calendar/day-notes.js";
import { buildManualSessionAddPanel } from "../dist/renderer/calendar/details_manual_add.js";
import { minutesFormForSession } from "../dist/renderer/calendar/details_minutes_form.js";
import { buildTodaySessionItem } from "../dist/renderer/calendar/details_session_today.js";
import { installFakeDom } from "./helpers/fake-dom.mjs";

const ROW = {
    book_id: "book-1",
    date: "2026-11-05",
    finish: true,
    minutes: 30,
    session_index: 1,
    title: "Metaphysics",
    words_planned: 1000,
};

const NOOP = () => undefined;

test("Schedule uses the shared Add Book button for manual sessions", (context) => {
    const DOM = installFakeDom();
    context.after(() => DOM.restore());
    const PANEL = buildManualSessionAddPanel({
        existingBookIds: [],
        interactionHandlers: {
            getBookById: () => null,
            listSessionBooks: () => [{ bookId: ROW.book_id, title: ROW.title }],
        },
    });

    assert.equal(PANEL.querySelector(".btn-primary").textContent, "Add book");
});

function calendarHandlers() {
    const STATE = { scheduleCompletions: {} };
    let book = {
        author: "Aristotle",
        book_id: ROW.book_id,
        pages_read: 50,
        pages_total: 200,
        progress_percent: 25,
        status: "in_progress",
        title: ROW.title,
    };
    return configureAppCalendarInteractions({
        applyStateMutation: (mutation) => Object.assign(STATE, mutation),
        configureCalendarInteractions: NOOP,
        getBookById: () => book,
        queuePersist: NOOP,
        setStatus: NOOP,
        state: STATE,
        updateBookProgress: (_id, updates) => {
            book = withUpdatedProgress(book, updates);
            return book;
        },
    });
}

function cardFixture(handlers) {
    return buildTodaySessionItem({
        interactionHandlers: handlers,
        rerenderDetails: NOOP,
        row: ROW,
        state: { rows: [ROW], totalsByBookId: {} },
    });
}

test("the day names the books that end or are due on it", (context) => {
    const DOM = installFakeDom();
    context.after(() => DOM.restore());
    const [BLOCK] = dayNotesBlock({
        deadlines: [],
        expected: ["Metaphysics", "Emma"],
        finished: ["Ulysses"],
    });

    assert.deepEqual(
        BLOCK.querySelectorAll(".pair").map((pair) =>
            pair.children.map((child) => child.textContent),
        ),
        [
            ["Finished", "Ulysses"],
            ["Estimated finish", "Metaphysics, Emma"],
        ],
    );
    assert.deepEqual(
        dayNotesBlock({ deadlines: [], expected: [], finished: [] }),
        [],
    );
});

test("a completed session says so and can be undone", (context) => {
    const DOM = installFakeDom();
    context.after(() => DOM.restore());
    const HANDLERS = calendarHandlers();
    cardFixture(HANDLERS).querySelector(".btn-session-completion").click();
    const DONE = cardFixture(HANDLERS);

    assert.ok(DONE.classList.contains("is-done"));
    assert.ok(DONE.querySelector(".day-session-done"));
    assert.equal(
        DONE.querySelector(".btn-session-completion").textContent,
        "Reopen session",
    );
});

function editorNodes(form) {
    const INPUT = form.querySelector("input");
    INPUT.select = NOOP;
    return {
        action: form.querySelector(".btn-session-edit"),
        input: INPUT,
        value: form.querySelector(".day-session-metric-value"),
    };
}

function editorEvent(key) {
    return { key, preventDefault: NOOP };
}

test("a session's progress is entered as Page reached or % reached", (context) => {
    const DOM = installFakeDom();
    context.after(() => DOM.restore());
    const UNIT = cardFixture(calendarHandlers())
        .querySelector(".day-ending-metric")
        .querySelector("select");

    assert.deepEqual(
        UNIT.children.map((option) => option.textContent),
        ["Page reached", "% reached"],
    );
});

test("ending percent edits inline and completion uses its own action", (context) => {
    const DOM = installFakeDom();
    context.after(() => DOM.restore());
    const HANDLERS = calendarHandlers();
    const CARD = cardFixture(HANDLERS);
    const FORM = CARD.querySelector(".day-ending-metric");
    const UNIT = FORM.querySelector("select");
    const { action, input, value } = editorNodes(FORM);

    assert.equal(value.textContent, "200");
    UNIT.value = "percent";
    UNIT.onchange();
    assert.equal(value.textContent, "100%");
    assert.equal(input.hidden, true);
    action.click();
    assert.equal(input.value, "100");
    assert.equal(input.hidden, false);
    assert.equal(value.hidden, true);

    input.value = "60";
    FORM.onsubmit(editorEvent("Enter"));
    assert.equal(value.textContent, "60%");
    assert.equal(input.hidden, true);
    assert.equal(CARD.classList.contains("is-done"), false);
    assert.deepEqual(HANDLERS.getBookById(ROW.book_id).pages_read, 120);
    assert.equal(HANDLERS.isSessionCompleted("2026-11-05|1|book-1"), false);

    const COMPLETION = CARD.querySelector(".btn-session-completion");
    assert.equal(COMPLETION.getAttribute("aria-pressed"), "false");
    assert.equal(COMPLETION.classList.contains("btn-primary"), false);
    assert.equal(COMPLETION.textContent, "Complete session");
    COMPLETION.click();
    assert.equal(HANDLERS.isSessionCompleted("2026-11-05|1|book-1"), true);
});

test("duration editing keeps the label and cancels or saves in place", (context) => {
    const DOM = installFakeDom();
    context.after(() => DOM.restore());
    const SAVES = [];
    const FORM = minutesFormForSession({
        interactionHandlers: {
            onSessionMinutesUpdated: (payload) => {
                SAVES.push(payload.minutes);
                return true;
            },
        },
        rerenderDetails: NOOP,
        row: ROW,
    });
    const { action, input, value } = editorNodes(FORM);

    assert.equal(value.textContent, "30");
    const NAME = action.getAttribute("aria-label");
    assert.equal(NAME, "Edit duration, 30 minutes: Metaphysics");
    assert.equal(input.hidden, true);
    action.click();
    assert.equal(input.hidden, false);
    input.value = "42";
    input.onkeydown(editorEvent("Escape"));
    assert.equal(input.hidden, true);
    assert.equal(input.value, "30");
    assert.deepEqual(SAVES, []);

    action.click();
    input.value = "45";
    FORM.onsubmit(editorEvent("Enter"));
    assert.deepEqual(SAVES, [45]);
    assert.equal(input.hidden, true);
});

test("ending page saves the numeric value and leaves the session incomplete", (context) => {
    const DOM = installFakeDom();
    context.after(() => DOM.restore());
    const HANDLERS = calendarHandlers();
    const FORM = cardFixture(HANDLERS).querySelector(".day-ending-metric");
    const { action, input, value } = editorNodes(FORM);

    action.click();
    assert.equal(input.value, "200");
    input.value = "140";
    FORM.onsubmit(editorEvent("Enter"));
    assert.equal(value.textContent, "140");
    assert.equal(HANDLERS.getBookById(ROW.book_id).pages_read, 140);
    assert.equal(HANDLERS.isSessionCompleted("2026-11-05|1|book-1"), false);
});

test("an ending percentage keeps two decimals and an ending page is whole", (context) => {
    const DOM = installFakeDom();
    context.after(() => DOM.restore());
    const FORM =
        cardFixture(calendarHandlers()).querySelector(".day-ending-metric");
    const UNIT = FORM.querySelector("select");
    const { action, input, value } = editorNodes(FORM);

    assert.equal(input.step, "1");
    UNIT.value = "percent";
    UNIT.onchange();
    action.click();
    assert.equal(input.step, "0.01");
    input.value = "33.33";
    FORM.onsubmit(editorEvent("Enter"));
    assert.equal(value.textContent, "33.33%");
});

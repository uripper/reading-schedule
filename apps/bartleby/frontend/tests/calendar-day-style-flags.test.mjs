import assert from "node:assert/strict";
import test from "node:test";

import {
    createDayButton,
    dayStyleFlags,
} from "../dist/renderer/calendar/month_day_button.js";
import { installFakeDom } from "./helpers/fake-dom.mjs";

const NO_MARKS = { hasDeadline: false, isDayOff: false, isDone: false };

/**
 * Creates local-midnight date fixture from `YYYY-MM-DD` text.
 * @param {string} dateText - Day key text.
 * @returns {Date} Date fixture.
 */
function day(dateText) {
    return new Date(`${dateText}T00:00:00`);
}

test("dayStyleFlags marks today with selection-friendly flags", () => {
    const FLAGS = dayStyleFlags({
        date: day("2026-02-21"),
        firstDate: day("2026-02-01"),
        keyForDay: "2026-02-21",
        rows: [{ finish: false }],
        selectedDate: "2026-02-21",
        todayKey: "2026-02-21",
    });

    assert.equal(FLAGS.isToday, true);
    assert.equal(FLAGS.isPast, false);
    assert.equal(FLAGS.isSelected, true);
    assert.equal(FLAGS.isMuted, false);
});

test("dayStyleFlags marks non-month cells as muted", () => {
    const FLAGS = dayStyleFlags({
        date: day("2026-01-31"),
        firstDate: day("2026-02-01"),
        keyForDay: "2026-01-31",
        rows: [{ finish: true }],
        selectedDate: "2026-02-02",
        todayKey: "2026-02-21",
    });

    assert.equal(FLAGS.isMuted, true);
    assert.equal(FLAGS.hasFinishRow, true);
});

test("dayStyleFlags keeps today flagged when another day is selected", () => {
    const FLAGS = dayStyleFlags({
        date: day("2026-02-21"),
        firstDate: day("2026-02-01"),
        keyForDay: "2026-02-21",
        rows: [{ finish: false }],
        selectedDate: "2026-02-18",
        todayKey: "2026-02-21",
    });

    assert.equal(FLAGS.isToday, true);
    assert.equal(FLAGS.isSelected, false);
    assert.equal(FLAGS.isPast, false);
});

test("dayStyleFlags ignores completed-only rows in month grid", () => {
    const FLAGS = dayStyleFlags({
        date: day("2026-02-20"),
        firstDate: day("2026-02-01"),
        keyForDay: "2026-02-20",
        rows: [{ completed: true, finish: false }],
        selectedDate: "2026-02-19",
        todayKey: "2026-02-21",
    });

    assert.equal(FLAGS.hasFinishRow, false);
});

test("calendar day announces its full date and session count", () => {
    const DOM = installFakeDom();
    try {
        const BUTTON = createDayButton({
            date: day("2026-12-07"),
            firstDate: day("2026-12-01"),
            keyForDay: "2026-12-07",
            marks: NO_MARKS,
            rows: [{ title: "Earthsea", minutes: 30 }],
            selectedDate: "2026-12-07",
            todayKey: "2026-12-07",
        });

        assert.equal(
            BUTTON.querySelector(".visually-hidden")?.textContent,
            "Monday, December 7, 2026",
        );
        assert.equal(
            BUTTON.querySelector(".day-date")?.getAttribute("aria-hidden"),
            "true",
        );
        assert.equal(
            BUTTON.querySelector(".day-event-count")?.textContent,
            "1 planned",
        );
    } finally {
        DOM.restore();
    }
});

function markedDay(marks, rows = []) {
    return createDayButton({
        date: day("2026-12-07"),
        firstDate: day("2026-12-01"),
        keyForDay: "2026-12-07",
        marks: { ...NO_MARKS, ...marks },
        rows,
        selectedDate: "",
        todayKey: "2026-12-07",
    });
}

test("calendar day tells planned sessions from completed ones", (context) => {
    const DOM = installFakeDom();
    context.after(() => DOM.restore());
    const ROWS = [{ title: "Earthsea", minutes: 30 }];

    assert.equal(markedDay({}).querySelector(".day-planned"), null);
    assert.ok(markedDay({}, ROWS).querySelector(".day-planned"));
    const DONE = markedDay({ isDone: true }, ROWS);
    assert.ok(DONE.querySelector(".day-done"));
    assert.equal(DONE.querySelector(".day-planned"), null);
});

test("calendar day marks a book's finish", (context) => {
    const DOM = installFakeDom();
    context.after(() => DOM.restore());

    assert.equal(
        markedDay({}, [{ finish: true }]).querySelector(".day-finish").title,
        "Estimated finish",
    );
    assert.equal(
        markedDay({}, [{ finish: false }]).querySelector(".day-finish"),
        null,
    );
});

test("calendar day shows deadlines and days off", (context) => {
    const DOM = installFakeDom();
    context.after(() => DOM.restore());

    assert.ok(markedDay({ hasDeadline: true }).querySelector(".day-deadline"));
    assert.equal(markedDay({}).querySelector(".day-deadline"), null);
    assert.ok(markedDay({ isDayOff: true }).classList.contains("is-day-off"));
});

/** Deadlines: the Library card and the status message say when a book is late. */
import assert from "node:assert/strict";
import test from "node:test";

import { applyPlanResultStatus } from "../dist/renderer/app/plan-status.js";
import { missedDeadlinesMessage } from "../dist/renderer/books/deadline-status.js";
import { bookFacts } from "../dist/renderer/books/presenters.js";
import { dayFromToday, libraryBook, sessionRow } from "./helpers/personas.mjs";

const DUE_IN_DAYS = 10;
const DUE = dayFromToday(DUE_IN_DAYS);

function cardDay(dayKey) {
    const DATE = new Date(`${dayKey}T00:00:00`);
    const SAME_YEAR = DATE.getFullYear() === new Date().getFullYear();
    return new Intl.DateTimeFormat(undefined, {
        day: "numeric",
        month: "short",
        ...(SAME_YEAR ? {} : { year: "numeric" }),
    }).format(DATE);
}

function cardText(fields, finishDate) {
    return bookFacts(libraryBook("dune", { deadline: DUE, ...fields }), {
        finishDate,
    })
        .map(({ label, value }) => `${label} ${value}`)
        .join("\n");
}

function message(lateness) {
    return missedDeadlinesMessage(
        lateness.map(([id]) => libraryBook(id, { deadline: DUE })),
        lateness.map(([id, days]) =>
            sessionRow(id, dayFromToday(DUE_IN_DAYS + days)),
        ),
    );
}

test("a card shows how late its book will finish", () => {
    const FINISH = dayFromToday(DUE_IN_DAYS + 8);

    assert.equal(
        cardText({}, FINISH),
        `Deadline ${cardDay(DUE)} · finishes ${cardDay(FINISH)} (8 days late)`,
    );
});

test("a card counts one late day in the singular", () => {
    assert.match(
        cardText({}, dayFromToday(DUE_IN_DAYS + 1)),
        /\(1 day late\)$/u,
    );
});

test("a card shows only the due date when the book is on time", () => {
    assert.equal(cardText({}, DUE), `Deadline ${cardDay(DUE)}`);
    assert.equal(cardText({}, undefined), `Deadline ${cardDay(DUE)}`);
});

test("a finished or dropped book is not called late", () => {
    const LATE = dayFromToday(DUE_IN_DAYS + 8);

    assert.equal(
        cardText({ status: "dropped" }, LATE),
        `Deadline ${cardDay(DUE)}`,
    );
    assert.equal(
        cardText({ finished_at: LATE, status: "read" }, LATE),
        `Deadline ${cardDay(DUE)}`,
    );
});

test("a past session is not the day an unfinished book finishes", () => {
    assert.equal(
        missedDeadlinesMessage(
            [libraryBook("dune", { deadline: dayFromToday(-9) })],
            [sessionRow("dune", dayFromToday(-3))],
        ),
        "",
    );
});

test("the status names the books that will miss their deadlines", () => {
    assert.equal(message([["dune", 0]]), "");
    assert.equal(
        message([
            ["dune", 1],
            ["emma", 0],
        ]),
        "1 book will miss its deadline: dune",
    );
    assert.equal(
        message([
            ["dune", 1],
            ["emma", 2],
        ]),
        "2 books will miss their deadlines: dune, emma",
    );
});

test("a long list of late books is shortened", () => {
    const LATE = ["a", "b", "c", "d", "e"].map((id) => [id, 1]);

    assert.equal(
        message(LATE),
        "5 books will miss their deadlines: a, b, c, and 2 more",
    );
});

/** What a finished plan reports: the status, the popup, and the log. */
function planReport(summary, deadlineWarning) {
    const REPORT = { logs: [], popups: [], statuses: [] };
    applyPlanResultStatus({
        addLog: (message) => REPORT.logs.push(message),
        data: { schedule: [], summary },
        deadlineWarning,
        setStatus: (...status) => REPORT.statuses.push(status),
        showDeadlineWarning: (message) => REPORT.popups.push(message),
        statusSuccessMessage: "Plan updated",
    });
    return REPORT;
}

test("a late book is shown and logged without calling the update a failure", () => {
    assert.deepEqual(planReport({ status: "FEASIBLE" }, "1 book is late"), {
        logs: ["1 book is late"],
        popups: ["1 book is late"],
        statuses: [["Plan updated", false, "success"]],
    });
});

test("no late books leaves the usual status and clears the warning", () => {
    assert.deepEqual(planReport({ status: "FEASIBLE" }, ""), {
        logs: [],
        popups: [""],
        statuses: [["Plan updated", false, "success"]],
    });
});

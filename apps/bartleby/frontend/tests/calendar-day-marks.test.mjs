import assert from "node:assert/strict";
import test from "node:test";

import { dayMarksLookup } from "../dist/renderer/calendar/day-marks.js";

const ROWS = [
    { book_id: "a", date: "2026-12-07", minutes: 20, session_index: 1 },
    { book_id: "b", date: "2026-12-07", minutes: 15, session_index: 2 },
];
const BOOKS = {
    a: { deadline: "2026-12-07", status: "in_progress" },
    b: { deadline: "2026-12-08", status: "read" },
};

function marksWith(isSessionCompleted) {
    return dayMarksLookup(
        { "2026-12-07": ROWS },
        {
            getBookById: (bookId) => BOOKS[bookId],
            isDayOff: (dateKey) => dateKey === "2026-12-09",
            isSessionCompleted,
            listSessionBooks: () => [{ bookId: "a" }, { bookId: "b" }],
        },
    );
}

const MARKS = marksWith((key) => key === "2026-12-07|1|a");

test("a day is done once every planned session was read", () => {
    assert.equal(MARKS("2026-12-07").isDone, false);
    const ALL_READ = marksWith(() => true);
    assert.equal(ALL_READ("2026-12-07").isDone, true);
    assert.equal(ALL_READ("2026-12-08").isDone, false);
});

test("only a book still being read marks its deadline", () => {
    assert.equal(MARKS("2026-12-07").hasDeadline, true);
    assert.equal(MARKS("2026-12-08").hasDeadline, false);
});

test("a day off is marked", () => {
    assert.equal(MARKS("2026-12-09").isDayOff, true);
    assert.equal(MARKS("2026-12-07").isDayOff, false);
});

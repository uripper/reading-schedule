/**
 * Shared fixtures for the ten reader personas (`persona-*.test.mjs`).
 * Their scheduling expectations live with the planner, in
 * `apps/bartleby/planner/src/native_planner/personas/`.
 */
import { dayKeyFromDate } from "../../dist/renderer/app/date_keys.js";
import { normalizeBook } from "../../dist/renderer/books/model-normalize.js";

/** Generous ceiling for work a reader waits on; a slow CI machine stays under it. */
const NOTICEABLE_DELAY_MS = 2000;

export function libraryBook(id, fields = {}) {
    return normalizeBook({
        book_id: id,
        title: id,
        words_total: 60_000,
        ...fields,
    });
}

/** Day key a number of days from today; negative values are in the past. */
export function dayFromToday(offset) {
    const DATE = new Date();
    DATE.setDate(DATE.getDate() + offset);
    return dayKeyFromDate(DATE);
}

export function sessionRow(bookId, date, fields = {}) {
    return {
        book_id: bookId,
        date,
        minutes: 30,
        session_index: 1,
        title: bookId,
        words_planned: 6000,
        ...fields,
    };
}

/** Runs work and fails when a reader would notice the wait. */
export function assertQuick(work) {
    const STARTED = performance.now();
    const RESULT = work();
    const ELAPSED = Math.round(performance.now() - STARTED);
    if (ELAPSED > NOTICEABLE_DELAY_MS) {
        throw new Error(`Took ${ELAPSED} ms; readers notice.`);
    }
    return RESULT;
}

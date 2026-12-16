/** The newcomer: an empty library, default settings, and values typed by accident. */
import assert from "node:assert/strict";
import test from "node:test";

import { runPlanGeneration } from "../dist/renderer/app/plan.js";
import { buildTodayScheduleSnapshot } from "../dist/renderer/app/today/today_schedule.js";
import {
    hasSchedulableLength,
    toPayloadBook,
} from "../dist/renderer/books/model-payload.js";
import { buildStatsSnapshot } from "../dist/renderer/stats/model.js";
import { libraryBook } from "./helpers/personas.mjs";

test("newcomer: an empty library shows calm zeros in Stats", () => {
    const STATS = buildStatsSnapshot({
        books: [],
        lastResult: null,
        scheduleCompletions: {},
        sessions: [],
    });

    assert.equal(STATS.completionRatePercent, 0);
    assert.equal(STATS.averageProgressPercent, 0);
    assert.equal(STATS.currentStreakDays, 0);
    assert.equal(STATS.projectedFinishCount, 0);
});

test("newcomer: Today opens before any plan exists", () => {
    const TODAY = buildTodayScheduleSnapshot(null, {}, []);

    assert.deepEqual(TODAY.books, []);
    assert.equal(TODAY.nextUncompletedRow, null);
});

test("newcomer: planning nothing is not an error and never asks the planner", async () => {
    const STATUSES = [];
    await runPlanGeneration({
        addLog: () => undefined,
        announce: () => undefined,
        collectBooks: () => [],
        collectSettings: () => ({}),
        onSuccess: () => Promise.resolve(true),
        plannerApi: { generate: () => assert.fail("no books to plan") },
        setStatus: (message, isError) => STATUSES.push({ isError, message }),
    });

    assert.deepEqual(STATUSES, [
        { isError: false, message: "No schedulable books to plan." },
    ]);
});

test("newcomer: a title alone is kept but waits for a length", () => {
    const BOOK = libraryBook("Dune", { words_total: null });

    assert.equal(BOOK.title, "Dune");
    assert.equal(BOOK.status, "to_read");
    assert.equal(hasSchedulableLength(BOOK), false);
});

test("newcomer: pages alone are enough to plan a book", () => {
    const BOOK = libraryBook("Dune", { pages_total: 100, words_total: null });

    assert.equal(toPayloadBook(BOOK).remaining_words, 30_000);
});

for (const VALUE of ["abc", "NaN", {}, undefined, null, ""]) {
    test(`newcomer: progress of ${JSON.stringify(VALUE)} counts as unstarted`, () => {
        const BOOK = libraryBook("Dune", { progress_percent: VALUE });

        assert.equal(BOOK.progress_percent, 0);
        assert.equal(toPayloadBook(BOOK).remaining_words, 60_000);
    });
}

for (const VALUE of [0, -5, "", "lots"]) {
    test(`newcomer: a daily limit of ${JSON.stringify(VALUE)} means no limit`, () => {
        const BOOK = libraryBook("Dune", { max_minutes_per_day: VALUE });

        assert.equal(toPayloadBook(BOOK).max_minutes_per_day, null);
    });
}

test("newcomer: out-of-range choices settle on the nearest real one", () => {
    const BOOK = libraryBook("Dune", {
        difficulty: 99,
        pages_read: 900,
        pages_total: 300,
        priority: -3,
        scheduled_days: ["Someday"],
    });

    assert.equal(BOOK.difficulty, 10);
    assert.equal(BOOK.priority, 1);
    assert.equal(BOOK.pages_read, 300);
    assert.equal(BOOK.scheduled_days.length, 7);
});

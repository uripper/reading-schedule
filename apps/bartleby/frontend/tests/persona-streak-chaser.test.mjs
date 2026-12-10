/** The streak chaser: reads late at night and trusts every number in Stats. */
import assert from "node:assert/strict";
import test, { mock } from "node:test";

import { streakFromDayMinutes } from "../dist/renderer/activity/day-minutes.js";
import { buildTodayScheduleSnapshot } from "../dist/renderer/app/today/today_schedule.js";
import { updatedProgressBook } from "../dist/renderer/books/controller-progress.js";
import { buildStatsSnapshot } from "../dist/renderer/stats/model.js";
import { dayFromToday, libraryBook, sessionRow } from "./helpers/personas.mjs";

// oxlint-disable-next-line node/no-process-env -- Pins the timezone so local day boundaries are deterministic.
process.env.TZ = "America/Los_Angeles";
/** 9 p.m. on 10 March in Los Angeles, already 11 March in UTC. */
const LATE_EVENING = new Date("2026-03-11T04:00:00Z");
const TODAY = "2026-03-10";
const LONG_STREAK = 3000;

test.beforeEach(() =>
    mock.timers.enable({ apis: ["Date"], now: LATE_EVENING }),
);
test.afterEach(() => mock.timers.reset());

function stats(fields) {
    return buildStatsSnapshot({
        books: [],
        lastResult: null,
        scheduleCompletions: {},
        sessions: [],
        ...fields,
    });
}

function planOf(...rows) {
    return { schedule: rows, summary: { per_book: {} } };
}

test("streak chaser: a book finished at 9 p.m. is dated today, not tomorrow", () => {
    const FINISHED = updatedProgressBook(
        libraryBook("a"),
        { progressPercent: 100 },
        {},
    );

    assert.equal(FINISHED.finished_at, TODAY);
});

test("streak chaser: late reading counts toward today", () => {
    const STATS = stats({
        dailyGoalMinutes: 10,
        sessions: [{ ended_at: LATE_EVENING.toISOString(), minutes: 10 }],
    });

    assert.equal(STATS.currentStreakDays, 1);
});

test("streak chaser: a years-long streak survives every clock change", () => {
    const MINUTES = new Map();
    for (let day = 0; day < LONG_STREAK; day += 1) {
        MINUTES.set(dayFromToday(-day), 30);
    }

    assert.equal(streakFromDayMinutes(MINUTES, 30), LONG_STREAK);
});

test("streak chaser: one missed day ends the streak", () => {
    const MINUTES = new Map([
        [dayFromToday(0), 30],
        [dayFromToday(-2), 30],
    ]);

    assert.equal(streakFromDayMinutes(MINUTES, 30), 1);
});

test("streak chaser: a dropped book is not projected to be finished", () => {
    const STATS = stats({
        books: [libraryBook("a", { status: "dropped" })],
        lastResult: planOf(sessionRow("a", "2026-02-01")),
    });

    assert.equal(STATS.projectedFinishCount, 0);
    assert.equal(STATS.monthlyFinishes[1], 0);
});

test("streak chaser: a deleted book is not projected to be finished", () => {
    const STATS = stats({ lastResult: planOf(sessionRow("gone", TODAY)) });

    assert.equal(STATS.projectedFinishCount, 0);
});

test("streak chaser: a book still being read is projected", () => {
    const STATS = stats({
        books: [libraryBook("a")],
        lastResult: planOf(sessionRow("a", "2026-04-01")),
    });

    assert.equal(STATS.projectedFinishCount, 1);
    assert.equal(STATS.monthlyFinishes[3], 1);
});

// Older data marks a book complete for a day without naming the session. The
// calendar honors that mark, so every other screen has to agree with it.
const OLD_MARK = { [`${TODAY}|a`]: true };

test("streak chaser: Stats agree with sessions the calendar shows as complete", () => {
    const STATS = stats({
        books: [libraryBook("a")],
        dailyGoalMinutes: 30,
        lastResult: planOf(sessionRow("a", TODAY)),
        scheduleCompletions: OLD_MARK,
    });

    assert.equal(STATS.completionRatePercent, 100);
    assert.equal(STATS.readingMinutesYear, 30);
    assert.equal(STATS.currentStreakDays, 1);
});

test("streak chaser: Today agrees with sessions the calendar shows as complete", () => {
    const SNAPSHOT = buildTodayScheduleSnapshot(
        planOf(sessionRow("a", TODAY)),
        OLD_MARK,
        [libraryBook("a")],
    );

    assert.equal(SNAPSHOT.completedSessions, 1);
    assert.equal(SNAPSHOT.nextUncompletedRow, null);
});

test("streak chaser: sessions not due yet do not hurt the completion rate", () => {
    const STATS = stats({
        lastResult: planOf(
            sessionRow("a", TODAY),
            sessionRow("a", dayFromToday(1)),
        ),
        scheduleCompletions: { [`${TODAY}|1|a`]: true },
    });

    assert.equal(STATS.completionRatePercent, 100);
});

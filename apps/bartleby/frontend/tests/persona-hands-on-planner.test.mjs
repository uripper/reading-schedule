/** The hands-on planner: edits, removes, and replans faster than plans arrive. */
import assert from "node:assert/strict";
import test, { mock } from "node:test";

import { prepareManualSessionAdd } from "../dist/renderer/app/calendar_interactions/calendar-interactions-manual-session-update-helpers.js";
import { replanPolicy } from "../dist/renderer/app/plan-replan-policy.js";
import { createPlanController } from "../dist/renderer/app/plan_controller.js";
import { mergeScheduleRows } from "../dist/renderer/app/schedule_preserve.js";
import { dayFromToday, libraryBook, sessionRow } from "./helpers/personas.mjs";

const TODAY = dayFromToday(0);
const TOMORROW = dayFromToday(1);
const DEBOUNCE_MS = 1000;
const QUICK_EDITS = 50;

function flush() {
    return new Promise((resolve) => {
        setImmediate(resolve);
    });
}

/** A controller whose plans finish only when the test says so. */
function planning(
    schedule = [sessionRow("old", TODAY)],
    library = [libraryBook("old")],
) {
    const STATE = { applied: [], requests: [] };
    const NOOP = () => undefined;
    const CONTROLLER = createPlanController({
        addLog: NOOP,
        announce: NOOP,
        collectAllBooks: () => library,
        collectBooks: () => [{ book_id: "old", title: "old" }],
        collectSettings: () => ({ wpm_base: 250 }),
        getBlockedDayBooks: () => ({}),
        getLastResult: () => ({ schedule, summary: null }),
        getScheduleCompletions: () => ({}),
        persistDraft: () => Promise.resolve(true),
        plannerApi: {
            generate: ({ settings }) =>
                new Promise((resolve, reject) => {
                    STATE.requests.push({ reject, resolve, settings });
                }),
        },
        renderCalendar: NOOP,
        setBookScheduleRows: NOOP,
        setLastResult: (result) => STATE.applied.push(result),
        setScheduleCompletions: NOOP,
        setStatus: NOOP,
        totalsFromSummary: () => ({}),
        updateTodayView: NOOP,
    });
    return { controller: CONTROLLER, state: STATE };
}

async function elapse() {
    mock.timers.tick(DEBOUNCE_MS);
    await flush();
}

function startDates(state) {
    return state.requests.map((request) => request.settings.start_date);
}

test.beforeEach(() => mock.timers.enable({ apis: ["setTimeout"] }));
test.afterEach(() => mock.timers.reset());

test("hands-on planner: a burst of edits makes one plan", async () => {
    const { controller: CONTROLLER, state: STATE } = planning();
    for (let edit = 0; edit < QUICK_EDITS; edit += 1) {
        CONTROLLER.queueAutoPlan();
    }
    await elapse();

    assert.equal(STATE.requests.length, 1);
});

test("hands-on planner: an edit before Replan Today runs does not cancel it", async () => {
    const { controller: CONTROLLER, state: STATE } = planning();
    CONTROLLER.replanToday();
    CONTROLLER.queueAutoPlan();
    await elapse();

    assert.deepEqual(startDates(STATE), [TODAY]);
});

test("hands-on planner: an edit while Replan Today is running does not cancel it", async () => {
    const { controller: CONTROLLER, state: STATE } = planning();
    CONTROLLER.replanToday();
    await elapse();
    CONTROLLER.queueAutoPlan();
    await elapse();

    assert.deepEqual(startDates(STATE), [TODAY, TODAY]);
});

test("hands-on planner: once Replan Today is done, later edits leave today alone", async () => {
    const { controller: CONTROLLER, state: STATE } = planning();
    CONTROLLER.replanToday();
    await elapse();
    STATE.requests[0].resolve({ schedule: [], summary: null });
    await flush();
    CONTROLLER.queueAutoPlan();
    await elapse();

    assert.deepEqual(startDates(STATE), [TODAY, TOMORROW]);
});

test("hands-on planner: a failed Replan Today is not retried behind their back", async () => {
    const { controller: CONTROLLER, state: STATE } = planning();
    CONTROLLER.replanToday();
    await elapse();
    STATE.requests[0].reject(new Error("no"));
    await flush();
    CONTROLLER.queueAutoPlan();
    await elapse();

    assert.deepEqual(startDates(STATE), [TODAY, TOMORROW]);
});

test("hands-on planner: switching workspace abandons Replan Today", async () => {
    const { controller: CONTROLLER, state: STATE } = planning();
    CONTROLLER.replanToday();
    await elapse();
    CONTROLLER.invalidatePendingRuns();
    STATE.requests[0].resolve({ schedule: [], summary: null });
    await flush();
    CONTROLLER.queueAutoPlan();
    await elapse();

    assert.deepEqual(startDates(STATE), [TODAY, TOMORROW]);
    assert.equal(STATE.applied.length, 0);
});

test("hands-on planner: a hand-placed session survives every replan", () => {
    const MINE = sessionRow("mine", TOMORROW, { locked: true });
    let rows = [MINE];
    for (let replan = 0; replan < QUICK_EDITS; replan += 1) {
        rows = mergeScheduleRows({
            nextRows: [
                sessionRow("mine", TOMORROW, { session_index: 2 }),
                sessionRow("other", TOMORROW, { session_index: 2 }),
            ],
            previousRows: rows,
        });
    }

    assert.deepEqual(
        rows.map((row) => row.book_id),
        ["mine", "other"],
    );
    assert.equal(rows[0], MINE);
});

test("hands-on planner: a removed book does not come back to that day", () => {
    const BLOCKED = { [`${TOMORROW}|gone`]: true };
    const ROWS = mergeScheduleRows({
        blockedDayBooks: BLOCKED,
        nextRows: [
            sessionRow("gone", TOMORROW),
            sessionRow("gone", dayFromToday(2)),
        ],
    });

    assert.deepEqual(
        ROWS.map((row) => row.date),
        [dayFromToday(2)],
    );
});

test("hands-on planner: a damaged saved session cannot stop planning", () => {
    const POLICY = replanPolicy({
        completions: {},
        explicitToday: false,
        previousRows: [
            sessionRow("mine", TOMORROW, {
                locked: true,
                minutes: "soon",
                words_planned: "some",
            }),
        ],
    });

    assert.equal(
        POLICY.settingsOverrides.reserved_minutes_by_date[TOMORROW],
        0,
    );
    assert.equal(POLICY.settingsOverrides.reserved_words_by_book_id.mine, 0);
});

/** Replans automatically and returns the request and the saved schedule. */
async function replanned(schedule, library) {
    const { controller: CONTROLLER, state: STATE } = planning(
        schedule,
        library,
    );
    CONTROLLER.queueAutoPlan();
    await elapse();
    STATE.requests[0].resolve({ schedule: [], summary: null });
    await flush();
    return {
        days: STATE.applied[0].schedule.map((row) => row.date),
        settings: STATE.requests[0].settings,
    };
}

test("hands-on planner: today's session is not planned again tomorrow", async () => {
    const { settings: SETTINGS } = await replanned([sessionRow("old", TODAY)]);

    assert.deepEqual(SETTINGS.reserved_words_by_book_id, { old: 6000 });
});

test("hands-on planner: a book finishing today frees its sequel tomorrow", async () => {
    const { settings: SETTINGS } = await replanned([sessionRow("old", TODAY)]);

    assert.deepEqual(SETTINGS.reserved_book_ids_by_date, { [TODAY]: ["old"] });
    assert.equal(SETTINGS.reserved_minutes_by_date, undefined);
});

test("hands-on planner: entering today's page counts that reading only once", async () => {
    const { settings: SETTINGS } = await replanned(
        [sessionRow("old", TODAY)],
        [libraryBook("old", { progress_updated_at: new Date().toISOString() })],
    );

    assert.equal(SETTINGS.reserved_words_by_book_id, undefined);
});

test("hands-on planner: Replan Today plans unfinished reading again", async () => {
    const { controller: CONTROLLER, state: STATE } = planning();
    CONTROLLER.replanToday();
    await elapse();

    assert.equal(
        STATE.requests[0].settings.reserved_words_by_book_id,
        undefined,
    );
});

test("hands-on planner: finishing a book clears the sessions placed for later", async () => {
    const { days: DAYS, settings: SETTINGS } = await replanned(
        [
            sessionRow("old", dayFromToday(-1)),
            sessionRow("old", TODAY),
            sessionRow("old", TOMORROW, { locked: true }),
        ],
        [libraryBook("old", { finished_at: TODAY, status: "read" })],
    );

    assert.deepEqual(DAYS, [dayFromToday(-1), TODAY]);
    assert.equal(SETTINGS.reserved_minutes_by_date, undefined);
});

test("hands-on planner: a book finished on another day leaves today", async () => {
    const { days: DAYS } = await replanned(
        [sessionRow("old", TODAY)],
        [
            libraryBook("old", {
                finished_at: dayFromToday(-1),
                status: "read",
            }),
        ],
    );

    assert.deepEqual(DAYS, []);
});

test("hands-on planner: dropped and deleted books leave the calendar", async () => {
    const { days: DAYS } = await replanned(
        [
            sessionRow("dropped", dayFromToday(-1)),
            sessionRow("dropped", TODAY, { locked: true }),
            sessionRow("deleted", TODAY),
            sessionRow("deleted", TOMORROW, { locked: true }),
        ],
        [libraryBook("dropped", { status: "dropped" })],
    );

    assert.deepEqual(DAYS, [dayFromToday(-1)]);
});

test("hands-on planner: a session placed for a book without a length stays", async () => {
    const { days: DAYS } = await replanned(
        [sessionRow("old", TOMORROW, { locked: true })],
        [libraryBook("old", { words_total: null })],
    );

    assert.deepEqual(DAYS, [TOMORROW]);
});

test("hands-on planner: a session placed to re-read a finished book stays", async () => {
    const READ = libraryBook("old", {
        finished_at: dayFromToday(-9),
        status: "read",
    });
    const ADDED = prepareManualSessionAdd({
        bookId: "old",
        collectSettings: () => ({}),
        date: TOMORROW,
        getBookById: () => READ,
        minutes: 30,
        setStatus: () => undefined,
        state: { lastResult: null },
    });
    const { days: DAYS } = await replanned(ADDED.nextResult.schedule, [READ]);

    assert.deepEqual(DAYS, [TOMORROW]);
});

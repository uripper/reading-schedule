/** The daily goal and streak cover every workspace, whichever one is open. */
import assert from "node:assert/strict";
import test from "node:test";

import { createDashboardRuntime } from "../dist/renderer/app/dashboard_runtime.js";
import { updateTodayDashboard } from "../dist/renderer/app/today/today.js";
import { buildStatsSnapshot } from "../dist/renderer/stats/model.js";
import {
    bindWorkspaceActivity,
    otherWorkspacesMinutes,
} from "../dist/renderer/workspaces/workspace-activity.js";
import { setLoadedWorkspace } from "../dist/renderer/workspaces/workspace-store.js";
import { installFakeDom } from "./helpers/fake-dom.mjs";
import { dayFromToday, sessionRow } from "./helpers/personas.mjs";
import { SOURCE_ID, TARGET_ID, workspaceLoad } from "./helpers/workspaces.mjs";

const TODAY = dayFromToday(0);

/** A saved workspace with one session today, read unless stated otherwise. */
function snapshot(id, minutes, read = true) {
    return {
        state: {
            last_result: { schedule: [sessionRow(id, TODAY, { minutes })] },
            schedule_completions: read ? { [`${TODAY}|${id}`]: true } : {},
            sessions: [],
        },
        summary: { id },
    };
}

async function track(snapshots, onChanged = () => undefined) {
    const LOGS = [];
    const STOP = bindWorkspaceActivity({
        addLog: (message) => LOGS.push(message),
        api: { snapshots },
        onChanged,
    });
    await new Promise(setImmediate);
    return { LOGS, STOP };
}

const BOTH = () =>
    Promise.resolve([snapshot(SOURCE_ID, 20), snapshot(TARGET_ID, 10)]);

function open(workspaceId) {
    setLoadedWorkspace(workspaceLoad(workspaceId));
}

/** Today's total: the open workspace's own minutes plus the others'. */
function todayTotal(ownMinutes) {
    return ownMinutes + (otherWorkspacesMinutes().get(TODAY) ?? 0);
}

test("today's minutes are the same in every workspace", async (context) => {
    open(SOURCE_ID);
    const { STOP } = await track(BOTH);
    context.after(STOP);

    assert.equal(todayTotal(20), 30);
    open(TARGET_ID);
    assert.equal(todayTotal(10), 30);
});

test("sessions not read yet do not count", async (context) => {
    open(SOURCE_ID);
    const { STOP } = await track(() =>
        Promise.resolve([snapshot(TARGET_ID, 10, false)]),
    );
    context.after(STOP);

    assert.equal(todayTotal(20), 20);
});

test("switching workspaces re-reads the one just left", async (context) => {
    let sourceMinutes = 20;
    open(SOURCE_ID);
    let redraws = 0;
    const { STOP } = await track(
        () => Promise.resolve([snapshot(SOURCE_ID, sourceMinutes)]),
        () => {
            redraws += 1;
        },
    );
    context.after(STOP);
    sourceMinutes = 45;
    open(TARGET_ID);
    await new Promise(setImmediate);

    assert.equal(todayTotal(0), 45);
    assert.equal(redraws, 2);
});

test("a failed read is logged and leaves the open workspace's minutes", async (context) => {
    open(SOURCE_ID);
    const { LOGS, STOP } = await track(() => Promise.reject(new Error("disk")));
    context.after(STOP);

    assert.equal(LOGS.length, 1);
    assert.equal(todayTotal(20), 20);
});

test("both dashboards receive the other workspaces' minutes", async (context) => {
    open(SOURCE_ID);
    const { STOP } = await track(BOTH);
    context.after(STOP);
    const PAYLOADS = [];
    createDashboardRuntime({
        collectAllBooks: () => [],
        state: { preferences: {} },
        updateStatsView: (payload) => PAYLOADS.push(payload),
        updateTodayDashboard: (payload) => PAYLOADS.push(payload),
    }).updateDashboards();

    assert.equal(PAYLOADS.length, 2);
    for (const PAYLOAD of PAYLOADS) {
        assert.equal(PAYLOAD.otherWorkspacesMinutes.get(TODAY), 10);
    }
});

test("reading split between workspaces keeps the streak", () => {
    const STATS = buildStatsSnapshot({
        books: [],
        dailyGoalMinutes: 30,
        lastResult: null,
        otherWorkspacesMinutes: new Map([[TODAY, 10]]),
        scheduleCompletions: {},
        sessions: [{ ended_at: new Date().toISOString(), minutes: 20 }],
    });

    assert.equal(STATS.currentStreakDays, 1);
    assert.equal(STATS.readingMinutesYear, 20);
});

test("the header shows every workspace's minutes against the daily goal", (context) => {
    const DOM = installFakeDom();
    context.after(() => DOM.restore());
    const FRAME = globalThis.requestAnimationFrame;
    globalThis.requestAnimationFrame = () => 0;
    context.after(() => {
        globalThis.requestAnimationFrame = FRAME;
    });
    const FIND = DOM.document.getElementById.bind(DOM.document);
    DOM.document.getElementById = (id) =>
        FIND(id) ?? DOM.createElement("div", id);
    updateTodayDashboard({
        books: [],
        defaultDailyGoalMinutes: 30,
        featureFlags: {},
        lastResult: null,
        otherWorkspacesMinutes: new Map([[TODAY, 10]]),
        preferences: { dailyGoalMinutes: 30 },
        scheduleCompletions: {},
        sessions: [{ ended_at: new Date().toISOString(), minutes: 20 }],
    });

    assert.equal(FIND("todayGoalText").textContent, "30/30 Minutes");
});

import assert from "node:assert/strict";
import test from "node:test";

import {
    formatGoalText,
    formatHeaderSessionsText,
    formatStreakText,
    isHeaderGoalComplete,
    isHeaderSessionsComplete,
} from "../dist/renderer/app/today/today_header.js";

test("header sessions text formats zero counts", () => {
    assert.equal(formatHeaderSessionsText(0, 0), "0 / 0 sessions");
});

test("header sessions text formats in-progress counts", () => {
    assert.equal(formatHeaderSessionsText(3, 5), "3 / 5 sessions");
});

test("header sessions text never counts past the schedule", () => {
    assert.equal(formatHeaderSessionsText(9, 6), "6 / 6 sessions");
});

test("header streak text counts days", () => {
    assert.equal(formatStreakText(0), "0 days");
    assert.equal(formatStreakText(1), "1 day");
    assert.equal(formatStreakText(4), "4 days");
});

test("header goal text shows minutes read of the goal", () => {
    assert.equal(formatGoalText(12, 30), "12 / 30 min");
});

test("header completion helper computes goal completion", () => {
    assert.equal(isHeaderGoalComplete(30, 30), true);
    assert.equal(isHeaderGoalComplete(29, 30), false);
});

test("header completion helper computes sessions completion", () => {
    assert.equal(isHeaderSessionsComplete(6, 7), false);
    assert.equal(isHeaderSessionsComplete(7, 7), true);
    assert.equal(isHeaderSessionsComplete(0, 0), false);
});

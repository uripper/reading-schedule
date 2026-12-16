/** The weekend reader: no reading on weekdays, and long holidays. */
import assert from "node:assert/strict";
import test, { after, beforeEach } from "node:test";

import { installFakeDom } from "./helpers/fake-dom.mjs";

const HARNESS = installFakeDom();
const { FIELDS, WEEKDAYS, weekdayMinutesEnabledId, weekdayMinutesInputId } =
    await import("../dist/renderer/settings/config.js");
const { dayOffDatesFromInput } =
    await import("../dist/renderer/settings/day-off-dates.js");
const { collectSettingsForm } =
    await import("../dist/renderer/settings/serialize_collect.js");
const { fillSettingsForm } =
    await import("../dist/renderer/settings/serialize_fill.js");
const { renderWeekdayGrid } =
    await import("../dist/renderer/settings/weekday-minutes.js");

after(() => {
    HARNESS.restore();
});

function append(tagName, id) {
    HARNESS.document.body.append(HARNESS.createElement(tagName, id));
}

beforeEach(() => {
    HARNESS.document.body.replaceChildren();
    for (const FIELD of Object.values(FIELDS).flat()) {
        append("input", FIELD.id);
    }
    append("div", "weekdayGrid");
    renderWeekdayGrid();
});

function node(id) {
    return HARNESS.document.getElementById(id);
}

function setWeekday(key, minutes) {
    node(weekdayMinutesEnabledId(key)).checked = true;
    node(weekdayMinutesInputId(key)).value = minutes;
}

test("weekend reader: zero minutes on Monday means no reading on Monday", () => {
    setWeekday("Mon", "0");

    assert.deepEqual(collectSettingsForm([]).minutes_by_weekday, { Mon: 0 });
});

test("weekend reader: the weekday field accepts zero", () => {
    assert.equal(node(weekdayMinutesInputId("Mon")).min, "0");
});

test("weekend reader: a checked weekday left blank keeps the usual minutes", () => {
    setWeekday("Mon", "");

    assert.deepEqual(collectSettingsForm([]).minutes_by_weekday, {});
});

test("weekend reader: a weekday off is still off after a restart", () => {
    setWeekday("Mon", "0");
    const SAVED = collectSettingsForm([]);
    for (const [KEY] of WEEKDAYS) {
        node(weekdayMinutesEnabledId(KEY)).checked = false;
    }

    fillSettingsForm(SAVED, () => undefined);

    assert.equal(node(weekdayMinutesEnabledId("Mon")).checked, true);
    assert.equal(node(weekdayMinutesInputId("Mon")).value, "0");
    assert.deepEqual(collectSettingsForm([]).minutes_by_weekday, { Mon: 0 });
});

test("weekend reader: a holiday may be picked backward", () => {
    assert.deepEqual(dayOffDatesFromInput("2026-05-03 to 2026-05-01"), [
        "2026-05-01",
        "2026-05-02",
        "2026-05-03",
    ]);
});

test("weekend reader: a holiday across a clock change skips no day", () => {
    const DAYS = dayOffDatesFromInput("2026-03-01 to 2026-04-05");

    assert.equal(DAYS.length, 36);
    assert.equal(new Set(DAYS).size, 36);
});

test("weekend reader: a holiday includes a leap day", () => {
    assert.ok(
        dayOffDatesFromInput("2028-02-28 to 2028-03-01").includes("2028-02-29"),
    );
});

test("weekend reader: a date that does not exist is ignored", () => {
    assert.deepEqual(dayOffDatesFromInput("2026-02-30"), []);
});

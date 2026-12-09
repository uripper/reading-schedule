import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test, { after } from "node:test";

import { installFakeDom } from "./helpers/fake-dom.mjs";

const HARNESS = installFakeDom();
const { FIELDS, WEEKDAYS, weekdayMinutesEnabledId, weekdayMinutesInputId } =
    await import("../dist/renderer/settings/config.js");
const { parseSettings } = await import("@reading-schedule/contracts");
const { initSettingsGrid } = await import("../dist/renderer/settings.js");
const { collectSettingsForm } =
    await import("../dist/renderer/settings/serialize_collect.js");
const { fillSettingsForm } =
    await import("../dist/renderer/settings/serialize_fill.js");
const { renderGrid } = await import("../dist/renderer/settings/render.js");
const { showUsualMinutes, renderWeekdayGrid } =
    await import("../dist/renderer/settings/weekday-minutes.js");
const {
    DEFAULT_MAX_BLOCKS_PER_BOOK_PER_DAY,
    DEFAULT_PLAN_MODE,
    DEFAULT_TIME_QUANTUM_MINUTES,
} = await import("../dist/renderer/settings/defaults.js");
const { minimumPlannerStartDate } =
    await import("../dist/renderer/settings/start_date.js");

after(() => {
    HARNESS.restore();
});

function appendNode(tagName, id, type = "text") {
    const NODE = HARNESS.createElement(tagName, id);
    if (NODE instanceof globalThis.HTMLInputElement) {
        NODE.type = type;
    }
    HARNESS.document.body.append(NODE);
    return NODE;
}

function inputTypeForField(field) {
    if (field.type === "checkbox") {
        return "checkbox";
    }
    return "text";
}

function appendFieldNode(field) {
    if (field.type === "select") {
        appendNode("select", field.id);
        return;
    }
    appendNode("input", field.id, inputTypeForField(field));
}

function appendSettingsFieldNodes() {
    for (const GROUP of Object.values(FIELDS)) {
        for (const FIELD of GROUP) {
            appendFieldNode(FIELD);
        }
    }
}

function installSettingsDom() {
    appendNode("input", "dayOffPicker");
    appendNode("button", "addDayOffBtn");
    appendNode("div", "dayOffList");
    appendSettingsFieldNodes();
    for (const [KEY] of WEEKDAYS) {
        appendNode("input", weekdayMinutesEnabledId(KEY), "checkbox");
        appendNode("input", weekdayMinutesInputId(KEY), "text");
    }
}

test("Days Off places Clear and Add Days Off in the same date-control grid", (context) => {
    context.mock.getter(globalThis, "navigator", () => undefined);
    const DOCUMENT = HARNESS.document;
    DOCUMENT.querySelectorAll = (selector) =>
        DOCUMENT.body.querySelectorAll(selector);
    context.after(() => {
        delete DOCUMENT.querySelectorAll;
    });
    installSettingsDom();
    for (const ID of [
        "planGrid",
        "minutesGrid",
        "displayGrid",
        "weekdayGrid",
    ]) {
        appendNode("div", ID);
    }

    initSettingsGrid();

    const PICKER = HARNESS.document.getElementById("dayOffPicker");
    const ADD = HARNESS.document.getElementById("addDayOffBtn");
    const SHELL = PICKER.closest(".date-input-shell");
    assert.equal(SHELL.querySelector(".date-input-clear").parentElement, SHELL);
    assert.equal(ADD.parentElement, SHELL);
});

test("settings fill shows core planning defaults when unset", () => {
    installSettingsDom();
    fillSettingsForm({}, () => undefined);

    assert.equal(
        HARNESS.document.getElementById("minutes_per_day").value,
        "30",
    );
    assert.equal(HARNESS.document.getElementById("wpm_base").value, "250");
    assert.equal(
        HARNESS.document.getElementById("min_books_per_day").value,
        "1",
    );
});

test("collectSettingsForm saves the minimum books per day", () => {
    installSettingsDom();
    HARNESS.document.getElementById("min_books_per_day").value = "3";

    assert.equal(parseSettings(collectSettingsForm([])).min_books_per_day, 3);
});

test("a blank or zero minimum books per day means one book", () => {
    installSettingsDom();
    for (const VALUE of ["", "0", "-2"]) {
        HARNESS.document.getElementById("min_books_per_day").value = VALUE;

        assert.equal(collectSettingsForm([]).min_books_per_day, 1);
    }
});

test("collectSettingsForm still defaults blank start date to today", () => {
    installSettingsDom();

    const SETTINGS = collectSettingsForm([]);

    assert.equal(SETTINGS.start_date, minimumPlannerStartDate());
});

test("collectSettingsForm applies hidden planner defaults", () => {
    installSettingsDom();
    HARNESS.document.getElementById("max_books_per_day").value = "3";

    const SETTINGS = collectSettingsForm([]);

    assert.equal(SETTINGS.max_sessions_per_day, 3);
    assert.equal(
        SETTINGS.max_blocks_per_book_per_day,
        DEFAULT_MAX_BLOCKS_PER_BOOK_PER_DAY,
    );
    assert.equal(SETTINGS.plan_mode, DEFAULT_PLAN_MODE);
    assert.equal(SETTINGS.time_quantum_minutes, DEFAULT_TIME_QUANTUM_MINUTES);
    assert.equal(SETTINGS.end_date, undefined);
});

test("collectSettingsForm only saves checked custom weekday minutes", () => {
    installSettingsDom();
    HARNESS.document.getElementById(weekdayMinutesInputId("Mon")).value = "90";
    HARNESS.document.getElementById(weekdayMinutesEnabledId("Tue")).checked =
        true;
    HARNESS.document.getElementById(weekdayMinutesInputId("Tue")).value = "45";

    const SETTINGS = collectSettingsForm([]);

    assert.deepEqual(SETTINGS.minutes_by_weekday, { Tue: 45 });
    assert.deepEqual(parseSettings(SETTINGS).minutes_by_weekday, { Tue: 45 });
});

test("fillSettingsForm checks and enables persisted weekday overrides", () => {
    installSettingsDom();
    fillSettingsForm(
        {
            minutes_by_weekday: {
                Fri: 25,
            },
        },
        () => undefined,
    );

    assert.equal(
        HARNESS.document.getElementById(weekdayMinutesEnabledId("Fri")).checked,
        true,
    );
    assert.equal(
        HARNESS.document.getElementById(weekdayMinutesInputId("Fri")).disabled,
        false,
    );
    assert.equal(
        HARNESS.document.getElementById(weekdayMinutesInputId("Mon")).disabled,
        true,
    );
});

test("settings UI no longer exposes planner solver profile choices", () => {
    assert.equal(
        Object.values(FIELDS)
            .flat()
            .some((field) => field.id === "planner_solver_profile"),
        false,
    );
});

test("settings UI no longer exposes advanced planner categories", () => {
    assert.equal(Object.hasOwn(FIELDS, "weights"), false);
    assert.equal(Object.hasOwn(FIELDS, "window"), false);
});

function assertHtmlRemovedOldSettings(html) {
    assert.equal(html.includes("Optimization"), false);
    assert.equal(html.includes("Reading Speed by Difficulty"), false);
    assert.equal(html.includes('id="flagGamification"'), false);
    assert.equal(html.includes('id="themeSelect"'), false);
    assert.equal(html.includes('value="light"'), false);
    assert.equal(html.includes('id="windowGrid"'), false);
    assert.equal(html.includes('id="weightsGrid"'), false);
}

test("rendered planning fields put reading-speed help beside WPM", () => {
    const PLAN_GRID = appendNode("div", "planGrid");

    renderGrid("planGrid", FIELDS.plan);

    const LINK = PLAN_GRID.querySelector("a");
    assert.ok(LINK);
    assert.equal(
        LINK.attributes.get("href"),
        "https://www.readinglength.com/wpm",
    );
});

test("rendered weekday overrides include explicit custom checkboxes", () => {
    appendNode("div", "weekdayGrid");

    renderWeekdayGrid();

    assert.ok(HARNESS.document.getElementById(weekdayMinutesEnabledId("Mon")));
    assert.ok(HARNESS.document.getElementById(weekdayMinutesInputId("Mon")));
});

test("a weekday without minutes of its own shows the usual ones", () => {
    appendNode("input", "minutes_per_day").value = "30";
    const GRID = appendNode("div", "weekdayGrid");
    renderWeekdayGrid();
    const [MONDAY, TUESDAY] = GRID.children;
    MONDAY.querySelector(".field-number").value = "60";

    showUsualMinutes();

    assert.equal(MONDAY.querySelector(".field-number").value, "60");
    assert.equal(TUESDAY.querySelector(".field-number").value, "");
    assert.equal(TUESDAY.querySelector(".field-number").placeholder, "30");
});

test("shared desktop html only ships simplified settings controls", () => {
    const FRONTEND_HTML = readFileSync(
        new URL("../index.html", import.meta.url),
        "utf8",
    );
    const APP_HTML = readFileSync(
        new URL("../../../apps/bartleby/index.html", import.meta.url),
        "utf8",
    );

    assert.equal(FRONTEND_HTML.includes('type="date"'), false);
    assert.equal(APP_HTML.includes('type="date"'), false);
    assert.equal(FRONTEND_HTML.includes('id="planGrid"'), true);
    assert.equal(FRONTEND_HTML.includes('id="minutesGrid"'), true);
    assert.equal(APP_HTML.includes('id="planGrid"'), true);
    assert.equal(APP_HTML.includes('id="minutesGrid"'), true);
    assertHtmlRemovedOldSettings(FRONTEND_HTML);
    assertHtmlRemovedOldSettings(APP_HTML);
});

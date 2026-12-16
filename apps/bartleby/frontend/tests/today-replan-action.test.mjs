import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import { configureTodayInteractions } from "../dist/renderer/app/today/today_carousel_render.js";
import { installFakeDom } from "./helpers/fake-dom.mjs";

const INDEX_HTML = readFileSync(
    new URL("../index.html", import.meta.url),
    "utf8",
);
const NOOP = () => undefined;
const REPLAN_MESSAGE =
    "Rebuild today's unfinished sessions and the future schedule using your current library and reading budget. Completed sessions stay in place. Removed books can be scheduled again, and unfinished sessions you added manually may be replaced. If no books are eligible today, today may be left empty.";

function todayBindings(onReplanToday) {
    return {
        listSessionBooks: () => [],
        onManualSessionAdded: NOOP,
        onReplanToday,
        onSessionCompletionChanged: NOOP,
        onSessionMinutesUpdated: NOOP,
        onSessionProgressUpdated: NOOP,
        onSessionRemoved: NOOP,
        rerender: NOOP,
        rerenderToday: NOOP,
        setStatus: NOOP,
    };
}

function installRemoveChild(environment) {
    const BODY = environment.document.body;
    BODY.removeChild = (node) => {
        BODY.children = BODY.children.filter((child) => child !== node);
        return node;
    };
}

function openReplanDialog(dom, onReplanToday) {
    dom.createElement("button", "todayReplanBtn");
    configureTodayInteractions(todayBindings(onReplanToday));
    dom.document.getElementById("todayReplanBtn").click();
    return dom.document.body.querySelector(".action-confirm-dialog");
}

async function allowConfirmationToFinish() {
    await Promise.resolve();
    await Promise.resolve();
}

function assertReplanDialogCopy(dialog) {
    const TITLE_BAR = dialog.querySelector(".action-confirm-titlebar");
    assert.equal(
        TITLE_BAR.querySelector(".dialog-title").textContent,
        "Replan today",
    );
    assert.equal(
        dialog.querySelector(".action-confirm-message").textContent,
        REPLAN_MESSAGE,
    );
    assert.equal(dialog.querySelector(".action-confirm-warning"), null);
    assert.equal(
        dialog.querySelector(".action-confirm-cancel").textContent,
        "Cancel",
    );
    assert.equal(
        dialog.querySelector(".action-confirm-accept").textContent,
        "Replan today",
    );
}

test("Today labels its replan action beside the day's reading", () => {
    const ITINERARY = INDEX_HTML.slice(
        INDEX_HTML.indexOf('id="todayCarouselSection"'),
        INDEX_HTML.indexOf('id="todayCarouselTrack"'),
    );
    assert.match(
        ITINERARY,
        /<button[^>]*id="todayReplanBtn"[^>]*>\s*Replan today\s*</u,
    );
});

test("Today replan confirmation uses the requested copy", async () => {
    const DOM = installFakeDom();
    try {
        installRemoveChild(DOM);
        const DIALOG = openReplanDialog(DOM, NOOP);
        assertReplanDialogCopy(DIALOG);
        DIALOG.querySelector(".action-confirm-cancel").click();
        await allowConfirmationToFinish();
    } finally {
        DOM.restore();
    }
});

test("Today replan confirmation cancel keeps the plan unchanged", async () => {
    const DOM = installFakeDom();
    try {
        installRemoveChild(DOM);
        let callCount = 0;
        const DIALOG = openReplanDialog(DOM, () => {
            callCount += 1;
        });
        DIALOG.querySelector(".action-confirm-cancel").click();
        await allowConfirmationToFinish();
        assert.equal(callCount, 0);
    } finally {
        DOM.restore();
    }
});

test("Today replan confirmation invokes the explicit callback", async () => {
    const DOM = installFakeDom();
    try {
        installRemoveChild(DOM);
        let callCount = 0;
        const DIALOG = openReplanDialog(DOM, () => {
            callCount += 1;
        });
        DIALOG.querySelector(".action-confirm-accept").click();
        await allowConfirmationToFinish();
        assert.equal(callCount, 1);
    } finally {
        DOM.restore();
    }
});

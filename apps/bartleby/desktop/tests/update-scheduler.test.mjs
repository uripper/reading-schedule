/** Update checks run at launch and again when the reader returns, once one is due. */
import assert from "node:assert/strict";
import test from "node:test";

import { startAppUpdateScheduler } from "../src/updater/update-scheduler.ts";

const NOW_MS = Date.UTC(2026, 11, 10);

function visibleDocument() {
    const LISTENERS = new Set();
    return {
        addEventListener: (_type, listener) => LISTENERS.add(listener),
        removeEventListener: (_type, listener) => LISTENERS.delete(listener),
        returnToApp: () => {
            for (const LISTENER of LISTENERS) {
                LISTENER();
            }
        },
        visibilityState: "visible",
    };
}

function schedulerWith(checkResults) {
    const STATE = { checks: 0, errors: [] };
    const DOCUMENT = visibleDocument();
    const SCHEDULER = startAppUpdateScheduler({
        controller: {
            checkNow: () => {
                STATE.checks += 1;
                return checkResults.shift() ?? Promise.resolve();
            },
        },
        document: DOCUMENT,
        now: () => NOW_MS,
        reportError: (message, error) => {
            STATE.errors.push([message, error]);
        },
    });
    return { document: DOCUMENT, scheduler: SCHEDULER, state: STATE };
}

async function settle() {
    await new Promise((resolve) => {
        setImmediate(resolve);
    });
}

test("a check that failed is tried again when the reader returns", async () => {
    const FIXTURE = schedulerWith([Promise.reject(new Error("offline"))]);
    await settle();
    FIXTURE.document.returnToApp();
    await settle();
    FIXTURE.scheduler.dispose();
    assert.equal(FIXTURE.state.checks, 2);
    assert.equal(FIXTURE.state.errors.length, 1);
});

test("a check that succeeded is not repeated before the next one is due", async () => {
    const FIXTURE = schedulerWith([]);
    await settle();
    FIXTURE.document.returnToApp();
    await settle();
    FIXTURE.scheduler.dispose();
    assert.equal(FIXTURE.state.checks, 1);
});

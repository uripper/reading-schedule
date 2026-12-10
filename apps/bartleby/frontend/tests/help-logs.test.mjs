/** Logs sit behind a button in Help so the dialog opens on what readers need. */
import assert from "node:assert/strict";
import test from "node:test";

import { addLog, bindHelpLogs } from "../dist/renderer/help.js";
import { installFakeDom } from "./helpers/fake-dom.mjs";

function helpLogs(dom) {
    const BUTTON = dom.createElement("button", "helpLogsBtn");
    const OUTPUT = dom.createElement("pre", "logOutput");
    dom.document.body.append(BUTTON, OUTPUT);
    bindHelpLogs();
    return { BUTTON, OUTPUT };
}

test("logs start folded away behind Show logs", () => {
    const DOM = installFakeDom();
    try {
        const { BUTTON, OUTPUT } = helpLogs(DOM);
        assert.equal(OUTPUT.hidden, true);
        assert.equal(BUTTON.textContent, "Show logs");
        assert.equal(BUTTON.getAttribute("aria-expanded"), "false");
    } finally {
        DOM.restore();
    }
});

test("the logs button opens and closes the log", () => {
    const DOM = installFakeDom();
    try {
        const { BUTTON, OUTPUT } = helpLogs(DOM);
        addLog("Exported app data backup.");
        BUTTON.click();
        assert.equal(OUTPUT.hidden, false);
        assert.match(OUTPUT.textContent, /Exported app data backup\./u);
        assert.equal(BUTTON.textContent, "Hide logs");
        assert.equal(BUTTON.getAttribute("aria-expanded"), "true");
        BUTTON.click();
        assert.equal(OUTPUT.hidden, true);
        assert.equal(BUTTON.textContent, "Show logs");
    } finally {
        DOM.restore();
    }
});

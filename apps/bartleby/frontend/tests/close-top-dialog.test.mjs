/** The phone's back button closes the dialog on top before leaving the app. */
import assert from "node:assert/strict";
import test from "node:test";

import { closeTopDialog } from "../dist/renderer/accessibility/close-top-dialog.js";

function dialog({ onCancel } = {}) {
    const DIALOG = new EventTarget();
    DIALOG.closed = 0;
    DIALOG.close = () => {
        DIALOG.closed += 1;
    };
    if (onCancel) {
        DIALOG.addEventListener("cancel", onCancel);
    }
    return DIALOG;
}

function page(dialogs, focused = null) {
    return {
        activeElement: focused && { closest: () => focused },
        querySelectorAll: () => dialogs,
    };
}

test("with no dialog open, back is left to the phone", () => {
    assert.equal(closeTopDialog(page([])), false);
});

test("back closes the open dialog", () => {
    const DIALOG = dialog();
    assert.equal(closeTopDialog(page([DIALOG])), true);
    assert.equal(DIALOG.closed, 1);
});

test("back closes only the dialog on top", () => {
    const [UNDER, TOP] = [dialog(), dialog()];
    closeTopDialog(page([UNDER, TOP]));
    assert.deepEqual([UNDER.closed, TOP.closed], [0, 1]);
});

test("the focused dialog is the one on top, whatever the page order", () => {
    const [TOP, UNDER] = [dialog(), dialog()];
    closeTopDialog(page([TOP, UNDER], TOP));
    assert.deepEqual([TOP.closed, UNDER.closed], [1, 0]);
});

test("a dialog that handles its own cancel is not closed twice", () => {
    const DIALOG = dialog({ onCancel: (event) => event.preventDefault() });
    assert.equal(closeTopDialog(page([DIALOG])), true);
    assert.equal(DIALOG.closed, 0);
});

/** Late books are reported in a popup the reader can silence. */
import assert from "node:assert/strict";
import test from "node:test";

import { createDeadlineNotice } from "../dist/renderer/books/deadline-notice.js";
import { chooseAction } from "../dist/renderer/confirm/action-confirm.js";
import { installFakeDom } from "./helpers/fake-dom.mjs";

const WARNING = "1 book will miss its deadline: dune";
const OTHER_WARNING = "2 books will miss their deadlines: dune, emma";

const settle = () => new Promise(setImmediate);

function memoryStorage() {
    const VALUES = new Map();
    return {
        getItem: (key) => VALUES.get(key) ?? null,
        setItem: (key, value) => VALUES.set(key, value),
    };
}

/** A notice whose popups are answered with `choice`. */
function notice({ choice = "confirm", storage = memoryStorage() } = {}) {
    const SCREEN = { openDialog: null, shown: [] };
    const show = createDeadlineNotice({
        ask: async (message) => {
            SCREEN.shown.push(message);
            return choice;
        },
        openDialog: () => SCREEN.openDialog,
        storage: () => storage,
    });
    return { SCREEN, show, storage };
}

test("late books open a popup", () => {
    const { SCREEN, show } = notice();
    show(WARNING);
    assert.deepEqual(SCREEN.shown, [WARNING]);
});

test("no late books opens nothing", () => {
    const { SCREEN, show } = notice();
    show("");
    assert.deepEqual(SCREEN.shown, []);
});

test("replanning does not repeat a warning already seen", () => {
    const { SCREEN, show } = notice();
    show(WARNING);
    show(WARNING);
    show(OTHER_WARNING);
    assert.deepEqual(SCREEN.shown, [WARNING, OTHER_WARNING]);
});

test("a warning that was resolved is shown if it returns", () => {
    const { SCREEN, show } = notice();
    show(WARNING);
    show("");
    show(WARNING);
    assert.deepEqual(SCREEN.shown, [WARNING, WARNING]);
});

test("Don't show again silences every later warning, even after a restart", async () => {
    const { storage, show } = notice({ choice: "cancel" });
    show(WARNING);
    await settle();
    const { SCREEN, show: showLater } = notice({ storage });
    showLater(OTHER_WARNING);
    assert.deepEqual(SCREEN.shown, []);
});

for (const CHOICE of ["confirm", "dismiss"]) {
    test(`answering with ${CHOICE} keeps later warnings on`, async () => {
        const { SCREEN, show } = notice({ choice: CHOICE });
        show(WARNING);
        await settle();
        show(OTHER_WARNING);
        assert.equal(SCREEN.shown.length, 2);
    });
}

test("the popup waits for an open dialog and shows only the latest warning", () => {
    const { SCREEN, show } = notice();
    const DIALOG = new EventTarget();
    SCREEN.openDialog = DIALOG;
    show(WARNING);
    show(OTHER_WARNING);
    assert.deepEqual(SCREEN.shown, []);
    SCREEN.openDialog = null;
    DIALOG.dispatchEvent(new Event("close"));
    assert.deepEqual(SCREEN.shown, [OTHER_WARNING]);
});

test("a waiting warning is dropped once no book is late", () => {
    const { SCREEN, show } = notice();
    const DIALOG = new EventTarget();
    SCREEN.openDialog = DIALOG;
    show(WARNING);
    show("");
    SCREEN.openDialog = null;
    DIALOG.dispatchEvent(new Event("close"));
    assert.deepEqual(SCREEN.shown, []);
});

test("unavailable storage still shows the popup", () => {
    const SHOWN = [];
    const show = createDeadlineNotice({
        ask: async (message) => {
            SHOWN.push(message);
            return "cancel";
        },
        openDialog: () => null,
        storage: () => {
            throw new Error("storage is blocked");
        },
    });
    show(WARNING);
    assert.deepEqual(SHOWN, [WARNING]);
});

for (const [SELECTOR, CHOICE] of [
    [".action-confirm-accept", "confirm"],
    [".action-confirm-cancel", "cancel"],
    [".action-confirm-close", "dismiss"],
]) {
    test(`${SELECTOR} answers a popup with ${CHOICE}`, async (context) => {
        const DOM = installFakeDom();
        context.after(() => DOM.restore());
        const BODY = DOM.document.body;
        BODY.removeChild = (node) => {
            BODY.children = BODY.children.filter((child) => child !== node);
        };
        const ANSWER = chooseAction({
            confirmLabel: "OK",
            message: WARNING,
            title: "Missed deadlines",
        });
        BODY.querySelector(SELECTOR).click();
        assert.equal(await ANSWER, CHOICE);
    });
}

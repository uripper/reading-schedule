/** What any reviewer checks before opening the app: the shell's own markup. */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const HTML = readFileSync(new URL("../index.html", import.meta.url), "utf8");

function tags(name) {
    return HTML.match(new RegExp(`<${name}\\b[^>]*>`, "gu")) ?? [];
}

test("screen-reader specialist: the page says which language it speaks", () => {
    assert.match(HTML, /<html lang="en"/u);
});

test("low-vision specialist: pinch zoom is never turned off", () => {
    const [VIEWPORT] = tags("meta").filter((tag) => tag.includes('"viewport"'));
    assert.doesNotMatch(VIEWPORT, /user-scalable|maximum-scale/u);
});

test("screen-reader specialist: each dialog is named by its title", () => {
    const DIALOGS = tags("dialog");
    assert.ok(DIALOGS.length > 0);
    for (const DIALOG of DIALOGS) {
        const [, TITLE] = /aria-labelledby="(\w+)"/u.exec(DIALOG) ?? [];
        assert.match(HTML, new RegExp(`id="${TITLE}"`, "u"), DIALOG);
    }
});

test("interaction designer: no button submits a form by accident", () => {
    const BUTTONS = tags("button");
    assert.ok(BUTTONS.length > 0);
    assert.deepEqual(
        BUTTONS.filter((tag) => !/\btype="/u.test(tag)),
        [],
    );
});

test("keyboard user: the skip link is first and leads to the main content", () => {
    const [FIRST_LINK] = tags("a");
    assert.match(FIRST_LINK, /class="skip-link" href="#mainContent"/u);
    assert.ok(HTML.indexOf(FIRST_LINK) < HTML.indexOf("<header"));
    assert.match(HTML, /<main id="mainContent" tabindex="-1"/u);
});

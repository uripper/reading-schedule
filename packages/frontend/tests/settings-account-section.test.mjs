/** Settings offers an Account section in the shared and desktop shells. */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

for (const SHELL of ["../index.html", "../../../apps/bartleby/index.html"]) {
    test(`${SHELL} has an Account settings tab that says Coming soon!`, () => {
        const HTML = readFileSync(new URL(SHELL, import.meta.url), "utf8");

        assert.match(
            HTML,
            /<button[^>]*data-settings-section-target="account"[^>]*>\s*Account\s*<\/button>/u,
        );
        assert.match(
            HTML,
            /<article[^>]*data-settings-section="account"[^>]*\shidden>\s*<h2>Account<\/h2>\s*<p[^>]*>Coming soon!<\/p>\s*<\/article>/u,
        );
    });
}

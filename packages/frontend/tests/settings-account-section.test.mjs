/** Settings offers an Account section in the shared and desktop shells. */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

for (const SHELL of ["../index.html", "../../../apps/bartleby/index.html"]) {
    test(`${SHELL} places account sync controls under Account`, () => {
        const HTML = readFileSync(new URL(SHELL, import.meta.url), "utf8");

        assert.match(
            HTML,
            /<button[^>]*data-settings-section-target="account"[^>]*>\s*Account\s*<\/button>/u,
        );
        const ACCOUNT =
            HTML.match(
                /<article[^>]*data-settings-section="account"[\s\S]*?<\/article>/u,
            )?.[0] ?? "";
        assert.match(ACCOUNT, /id="accountNativeControls"[^>]*hidden/u);
        for (const ID of [
            "accountEmail",
            "accountGoogleSignIn",
            "accountSyncNow",
            "accountSignOut",
            "accountDeleteCloudData",
        ]) {
            assert.match(ACCOUNT, new RegExp(`id="${ID}"`, "u"));
        }
        assert.doesNotMatch(ACCOUNT, /id="accountCode"/u);
        assert.doesNotMatch(ACCOUNT, /recovery/iu);
    });
}

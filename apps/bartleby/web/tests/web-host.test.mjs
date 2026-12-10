import assert from "node:assert/strict";
import test from "node:test";

import { createWebHost } from "../src/web-host.ts";

const ORIGIN = "https://app.readbartleby.com";

/** Puts the page at `path` and records where the address bar is moved to. */
function visit(context, path) {
    const REPLACED = [];
    const LOCATION = new URL(`${ORIGIN}${path}`);
    const HISTORY = {
        replaceState: (_state, _title, url) => REPLACED.push(url),
    };
    for (const [NAME, VALUE] of [
        ["location", LOCATION],
        ["history", HISTORY],
    ]) {
        Object.defineProperty(globalThis, NAME, {
            configurable: true,
            value: VALUE,
        });
        context.after(() => {
            delete globalThis[NAME];
        });
    }
    return REPLACED;
}

function unusedInvoke() {
    throw new Error("No command expected.");
}

test("a sign-in callback is reported once as a startup link and cleared", async (context) => {
    const CALLBACK = "/auth/callback?code=abc&state=xyz";
    const REPLACED = visit(context, CALLBACK);
    const LINKS = [];

    await createWebHost(unusedInvoke).onSignInLink((url, atStartup) =>
        LINKS.push([url, atStartup]),
    );

    assert.deepEqual(LINKS, [[`${ORIGIN}${CALLBACK}`, true]]);
    assert.deepEqual(REPLACED, ["/"]);
});

test("any other page reports no sign-in link", async (context) => {
    const REPLACED = visit(context, "/");
    const LINKS = [];

    await createWebHost(unusedInvoke).onSignInLink((url) => LINKS.push(url));

    assert.deepEqual(LINKS, []);
    assert.deepEqual(REPLACED, []);
});

test("covers are shown from the address they were saved with", () => {
    const HOST = createWebHost(unusedInvoke);
    assert.equal(
        HOST.resolveCoverSrc("data:image/png;base64,AA=="),
        "data:image/png;base64,AA==",
    );
    assert.equal(HOST.nativeZoom, false);
    assert.equal(HOST.native, undefined);
});

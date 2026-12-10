/** Sign-in links run once even though the host repeats them after a reload. */
import assert from "node:assert/strict";
import test from "node:test";
import { createSignInLinks } from "../dist/account/sign-in-links.js";

const DESKTOP_CALLBACK = "bartleby://auth/callback";
const LINK = `${DESKTOP_CALLBACK}?state=one&code=first`;

function session(signInCallback = DESKTOP_CALLBACK) {
    const VALUES = new Map();
    const STORAGE = {
        getItem: (key) => VALUES.get(key) ?? null,
        setItem: (key, value) => VALUES.set(key, value),
    };
    const COMPLETED = [];
    const loadPage = () =>
        createSignInLinks(
            signInCallback,
            async (url) => {
                COMPLETED.push(url);
            },
            STORAGE,
        );
    return { COMPLETED, loadPage };
}

test("a link that launched the app completes sign-in", async () => {
    const { COMPLETED, loadPage } = session();
    await loadPage().resume(LINK);
    assert.deepEqual(COMPLETED, [LINK]);
});

test("a launch link is not repeated after the page reloads", async () => {
    const { COMPLETED, loadPage } = session();
    await loadPage().resume(LINK);
    await loadPage().resume(LINK);
    assert.deepEqual(COMPLETED, [LINK]);
});

test("a link opened while running is not repeated after the page reloads", async () => {
    const { COMPLETED, loadPage } = session();
    await loadPage().open(LINK);
    await loadPage().resume(LINK);
    assert.deepEqual(COMPLETED, [LINK]);
});

test("a reload during sign-in does not repeat the link", async () => {
    const { COMPLETED, loadPage } = session();
    const FIRST = loadPage().resume(LINK);
    await loadPage().resume(LINK);
    await FIRST;
    assert.deepEqual(COMPLETED, [LINK]);
});

test("opening the same link again retries it", async () => {
    const { COMPLETED, loadPage } = session();
    const LINKS = loadPage();
    await LINKS.open(LINK);
    await LINKS.open(LINK);
    assert.deepEqual(COMPLETED, [LINK, LINK]);
});

test("links for other purposes are ignored", async () => {
    const { COMPLETED, loadPage } = session();
    await loadPage().open("bartleby://elsewhere");
    assert.deepEqual(COMPLETED, []);
});

test("a web link completes sign-in on the web", async () => {
    const WEB_LINK =
        "https://app.readbartleby.com/auth/callback?state=S&code=C";
    const { COMPLETED, loadPage } = session(
        "https://app.readbartleby.com/auth/callback",
    );
    await loadPage().resume(WEB_LINK);
    assert.deepEqual(COMPLETED, [WEB_LINK]);
});

test("a link for another host's callback is ignored", async () => {
    const { COMPLETED, loadPage } = session(
        "https://app.readbartleby.com/auth/callback",
    );
    await loadPage().open(LINK);
    await loadPage().open("https://app.readbartleby.com/auth/callbackx?code=C");
    assert.deepEqual(COMPLETED, []);
});

/** Android learns about a release from the host and hands the APK download to the system. */
import assert from "node:assert/strict";
import test from "node:test";

import { androidUpdateCheck } from "../src/updater/android-update-check.ts";

const RELEASE = {
    currentVersion: "0.5.2-alpha",
    downloadUrl: "https://example.com/Bartleby.apk",
    notes: "Faster plans.",
    version: "0.5.3-alpha",
};

function checkWith(release) {
    const OPENED = [];
    const CHECK = androidUpdateCheck({
        findNewerRelease: () => Promise.resolve(release),
        openUrl: (url) => {
            OPENED.push(url);
            return Promise.resolve();
        },
    });
    return { check: CHECK, opened: OPENED };
}

test("no newer release means no update", async () => {
    assert.equal(await checkWith(null).check(), null);
});

test("a newer release is offered with its versions and notes", async () => {
    const CANDIDATE = await checkWith(RELEASE).check();
    assert.deepEqual(
        {
            body: CANDIDATE.body,
            currentVersion: CANDIDATE.currentVersion,
            version: CANDIDATE.version,
        },
        {
            body: "Faster plans.",
            currentVersion: "0.5.2-alpha",
            version: "0.5.3-alpha",
        },
    );
});

test("installing opens the APK download for the system to install", async () => {
    const FIXTURE = checkWith(RELEASE);
    const CANDIDATE = await FIXTURE.check();
    await CANDIDATE.downloadAndInstall();
    assert.deepEqual(FIXTURE.opened, [RELEASE.downloadUrl]);
});

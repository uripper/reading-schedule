/** Verifies a version bump changes versions and nothing else. */
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";

const APP_ROOT = path.resolve(import.meta.dirname, "..");
const NEXT_VERSION = "9.9.9-test";
const SCRIPT_PATH = "scripts/set-app-version.mjs";
const VERSION_FILES = [
    "package.json",
    "desktop/package.json",
    "desktop/src-tauri/tauri.conf.json",
    "web/package.json",
    "website/package.json",
    "contracts/package.json",
    "frontend/package.json",
    "desktop/src-tauri/Cargo.toml",
    "desktop/src-tauri/Cargo.lock",
];

function temporaryApp(context) {
    const ROOT = fs.mkdtempSync(path.join(os.tmpdir(), "app-version-"));
    context.after(() => {
        fs.rmSync(ROOT, { force: true, recursive: true });
    });
    for (const FILE of [
        ...VERSION_FILES,
        SCRIPT_PATH,
        "scripts/release-notes.mjs",
    ]) {
        const TARGET = path.join(ROOT, FILE);
        fs.mkdirSync(path.dirname(TARGET), { recursive: true });
        fs.copyFileSync(path.join(APP_ROOT, FILE), TARGET);
    }
    return ROOT;
}

function changedLines(before, after) {
    const BEFORE_LINES = before.split("\n");
    const AFTER_LINES = after.split("\n");
    assert.equal(AFTER_LINES.length, BEFORE_LINES.length);
    return AFTER_LINES.filter((line, index) => line !== BEFORE_LINES[index]);
}

test("setting a version changes only the version line of each file", (context) => {
    const ROOT = temporaryApp(context);
    execFileSync(process.execPath, [
        path.join(ROOT, SCRIPT_PATH),
        NEXT_VERSION,
    ]);

    for (const FILE of VERSION_FILES) {
        const CHANGED = changedLines(
            fs.readFileSync(path.join(APP_ROOT, FILE), "utf8"),
            fs.readFileSync(path.join(ROOT, FILE), "utf8"),
        );
        assert.equal(CHANGED.length, 1, FILE);
        assert.match(
            CHANGED[0],
            /^\s*"?version"?\s*[:=]\s*"9\.9\.9-test",?$/u,
            FILE,
        );
    }
});

/** Verifies the Windows launcher runs pnpm scripts that exist where it runs them. */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";

const SUITE_ROOT = path.resolve(import.meta.dirname, "../../..");
const LAUNCHER_PATH = path.join(
    SUITE_ROOT,
    "apps/bartleby/desktop/scripts/install_and_run_windows.ps1",
);
const RUN_CALL_PATTERN =
    /Invoke-Pnpm @\((?:"-C",\s*"(?<folder>[^"]+)",\s*)?"run",\s*"(?<script>[^"]+)"/gu;

test("the Windows launcher only runs scripts its target package defines", () => {
    const LAUNCHER = fs.readFileSync(LAUNCHER_PATH, "utf8");
    const RUN_CALLS = [...LAUNCHER.matchAll(RUN_CALL_PATTERN)];
    assert.notEqual(RUN_CALLS.length, 0);

    for (const { groups } of RUN_CALLS) {
        const { folder = ".", script } = groups;
        const MANIFEST_PATH = path.join(SUITE_ROOT, folder, "package.json");
        const MANIFEST = JSON.parse(fs.readFileSync(MANIFEST_PATH, "utf8"));
        assert.ok(
            Object.hasOwn(MANIFEST.scripts, script),
            `${MANIFEST_PATH} has no "${script}" script`,
        );
    }
});

/** The typed command names and the JSON file the Rust tests read must agree exactly. */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
    DESKTOP_ONLY_COMMANDS,
    HOST_COMMANDS,
} from "@reading-schedule/contracts";

const FILE = JSON.parse(
    readFileSync(
        new URL("../../contracts/src/host-commands.json", import.meta.url),
        "utf8",
    ),
);

test("TypeScript command names equal host-commands.json", () => {
    assert.deepEqual({ ...HOST_COMMANDS }, FILE.commands);
});

test("TypeScript desktop-only commands equal host-commands.json", () => {
    assert.deepEqual(
        [...DESKTOP_ONLY_COMMANDS].sort(),
        [...FILE.desktopOnly].sort(),
    );
});

/** Navigation keeps the same destinations and names across viewport sizes. */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const SHELL = readFileSync(new URL("../index.html", import.meta.url), "utf8");

function destinations(navClass) {
    const NAV = SHELL.match(
        new RegExp(`<nav class="${navClass}"[^>]*>([\\s\\S]*?)</nav>`),
    );
    assert.ok(NAV, `Missing ${navClass} navigation`);
    return [
        ...NAV[1].matchAll(
            /<button\b[^>]*data-tab="([^"]+)"[^>]*>([\s\S]*?)<\/button>/g,
        ),
    ].map((match) => ({
        destination: match[1],
        label: match[2].replaceAll(/<[^>]+>/g, "").trim(),
    }));
}

test("phone navigation preserves desktop labels and order", () => {
    assert.deepEqual(destinations("mobile-nav"), destinations("tabs"));
});

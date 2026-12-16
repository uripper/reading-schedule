/** Pins how DTCG tokens become `--app-*` custom properties. */
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { tokensCss } from "../scripts/build-tokens.mjs";

const SOURCE = {
    breakpoint: { compact: { $type: "dimension", $value: "920px" } },
    motion: {
        base: { $type: "duration", $value: "180ms" },
        fast: { $type: "duration", $value: "120ms" },
        slow: { $type: "duration", $value: "240ms" },
    },
    raised: {
        $root: { $type: "color", $value: "var(--color-fern)" },
        hover: { $type: "color", $value: "{raised}" },
    },
    space: {
        $description: "Not a token.",
        1: {
            $extensions: { compact: "0.25rem" },
            $type: "dimension",
            $value: "0.5rem",
        },
    },
};

test("a $root leaf takes its group's name and aliases become var()", () => {
    const CSS = tokensCss(SOURCE, "tokens/app.tokens.json");
    assert.match(CSS, /^ {2}--app-raised: var\(--color-fern\);$/mu);
    assert.match(CSS, /^ {2}--app-raised-hover: var\(--app-raised\);$/mu);
});

test("breakpoints stay out of the custom properties", () => {
    assert.doesNotMatch(tokensCss(SOURCE, "x.json"), /--app-breakpoint/u);
});

test("compact values apply below the compact breakpoint", () => {
    assert.match(
        tokensCss(SOURCE, "x.json"),
        /@media \(width <= 920px\) \{\n {2}:root \{\n {4}--app-space-1: 0\.25rem;/u,
    );
});

test("reduced motion zeroes every motion duration", () => {
    const CSS = tokensCss(SOURCE, "x.json");
    assert.match(
        CSS,
        /\(prefers-reduced-motion: reduce\)[^}]*--app-motion-fast: 0ms;/u,
    );
    assert.match(
        CSS,
        /:root\[data-reduce-motion="true"\] \{[^}]*--app-motion-slow: 0ms;/u,
    );
});

test("the header names the source file", () => {
    assert.match(
        tokensCss(SOURCE, "tokens/app.tokens.json"),
        /^\/\* Auto-generated from tokens\/app\.tokens\.json\. Do not edit by hand\. \*\//u,
    );
});

test("an unknown alias fails the build", () => {
    const BROKEN = { text: { $type: "color", $value: "{missing}" } };
    assert.throws(
        () => tokensCss(BROKEN, "x.json"),
        /Unknown token alias: missing/u,
    );
});

test("the command writes the stylesheet from paths relative to the caller", (context) => {
    const ROOT = fs.mkdtempSync(path.join(os.tmpdir(), "tokens-"));
    context.after(() => fs.rmSync(ROOT, { force: true, recursive: true }));
    fs.mkdirSync(path.join(ROOT, "tokens"));
    fs.writeFileSync(
        path.join(ROOT, "tokens", "app.tokens.json"),
        JSON.stringify(SOURCE),
    );
    execFileSync(
        process.execPath,
        [
            new URL("../scripts/build-tokens.mjs", import.meta.url).pathname,
            "tokens/app.tokens.json",
            "styles/generated/tokens.css",
        ],
        { cwd: ROOT },
    );
    const CSS = fs.readFileSync(
        path.join(ROOT, "styles", "generated", "tokens.css"),
        "utf8",
    );
    assert.equal(CSS, tokensCss(SOURCE, "tokens/app.tokens.json"));
});

test("the command also runs when called through a symlink, as pnpm links it", (context) => {
    const ROOT = fs.mkdtempSync(path.join(os.tmpdir(), "tokens-link-"));
    context.after(() => fs.rmSync(ROOT, { force: true, recursive: true }));
    const LINK = path.join(ROOT, "build-tokens.mjs");
    fs.symlinkSync(
        new URL("../scripts/build-tokens.mjs", import.meta.url).pathname,
        LINK,
    );
    fs.writeFileSync(
        path.join(ROOT, "app.tokens.json"),
        JSON.stringify(SOURCE),
    );
    execFileSync(process.execPath, [LINK, "app.tokens.json", "out.css"], {
        cwd: ROOT,
    });
    assert.ok(fs.existsSync(path.join(ROOT, "out.css")));
});

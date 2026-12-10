/** Each idea keeps one name on every screen that shows it. */
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import test from "node:test";
import { KEYWORD_SEARCH_HINT } from "../dist/renderer/books/keyword-search.js";
import { GROUP_OPTIONS_BASE } from "../dist/renderer/books/toolbar_options.js";
import { FIELDS } from "../dist/renderer/settings/config_fields.js";

const SHELL = readFileSync(new URL("../index.html", import.meta.url), "utf8");

/** Every TypeScript source file of the shared frontend. */
function sourceFiles() {
    const ROOT = new URL("../src/", import.meta.url);
    return readdirSync(ROOT, { recursive: true })
        .filter((name) => name.endsWith(".ts"))
        .map((name) => new URL(name, ROOT));
}

function visibleText(html) {
    return html
        .replaceAll(/<[^>]+>/g, " ")
        .replaceAll(/\s+/g, " ")
        .trim();
}

function settingsTabLabel(section) {
    const TAB = SHELL.match(
        new RegExp(
            `<button[^>]*data-settings-section-target="${section}"[^>]*>([\\s\\S]*?)</button>`,
        ),
    );
    assert.ok(TAB, `Missing settings tab for ${section}`);
    return visibleText(TAB[1]);
}

function settingsHeading(section) {
    const ARTICLE = SHELL.match(
        new RegExp(
            `data-settings-section="${section}"[^>]*>\\s*<h2>([^<]*)</h2>`,
        ),
    );
    assert.ok(ARTICLE, `Missing settings heading for ${section}`);
    return ARTICLE[1].trim();
}

test("the Kobo settings are named for e-readers, not for cloud sync", () => {
    assert.equal(settingsTabLabel("sync"), "E-readers");
    assert.equal(settingsHeading("sync"), "E-readers");
    assert.match(SHELL, /aria-label="E-reader links"/u);
});

test("the web account note names cloud sync", () => {
    assert.match(
        SHELL,
        /Cloud sync is available in the desktop and mobile apps\./u,
    );
});

test("the book form calls the shelf a shelf", () => {
    assert.match(SHELL, />Shelf and collections</u);
    assert.doesNotMatch(SHELL, /Bookshelf/u);
});

test("display settings speak of Library cards and After Book", () => {
    assert.match(SHELL, /<h3>Library cards<\/h3>/u);
    const LABELS = FIELDS.display.map(
        (field) => `${field.label} ${field.hint}`,
    );
    for (const LABEL of LABELS) {
        assert.doesNotMatch(LABEL, /blocker|dependency|metadata|Books cards/u);
    }
    assert.ok(LABELS.some((label) => label.includes("After Book")));
});

test("grouping by finish uses the estimated finish name", () => {
    const LABELS = GROUP_OPTIONS_BASE.map((option) => option.label);
    assert.ok(LABELS.includes("Estimated finish"));
    assert.ok(!LABELS.includes("Finish Date"));
});

test("keyword search describes deadlines as deadlines", () => {
    assert.match(KEYWORD_SEARCH_HINT, /deadline/u);
    assert.doesNotMatch(KEYWORD_SEARCH_HINT, /due date/u);
});

test("the empty Today message does not ask for a missing plan control", () => {
    const EMPTY = SHELL.match(/id="todayCarouselEmpty"[^>]*>([\s\S]*?)<\/p>/u);
    assert.ok(EMPTY);
    assert.doesNotMatch(visibleText(EMPTY[1]), /update your plan|carousel/u);
});

test("progress fields are named Page reached, and the plan's guess Estimated to reach", () => {
    const TODAY = SHELL.match(
        /<div class="today-measures">([\s\S]*?)<div class="today-progress">/u,
    );
    assert.ok(TODAY);
    const TODAY_TEXT = visibleText(TODAY[1]);
    assert.match(TODAY_TEXT, /Page reached/u);
    assert.match(TODAY_TEXT, /Estimated to reach/u);
    assert.doesNotMatch(TODAY_TEXT, /Current page|After session/u);
    assert.match(visibleText(SHELL), /% reached/u);
    assert.match(SHELL, />Page reached<input/u);
    assert.match(SHELL, />% reached<input/u);
    assert.doesNotMatch(
        SHELL,
        />Pages Read<input|>Progress %<input|% complete/u,
    );
});

/** Visible text of the markup's buttons, headings, summaries, and field labels. */
function controlTexts() {
    const PATTERN =
        /<(button|h[1-3]|summary|label)\b[^>]*>([\s\S]*?)<\/\1>|aria-label="([^"]+)"|<span class="settings-label">([^<]+)<\/span>/gu;
    return [...SHELL.matchAll(PATTERN)]
        .map((match) => visibleText(match.slice(2).find(Boolean) ?? ""))
        .filter((text) => text.length > 0);
}

test("buttons, headings, and labels use sentence case", () => {
    const TEXTS = controlTexts();
    for (const TEXT of [
        "Add book",
        "Save book",
        "Reading plan",
        "Days off",
        "Add days off",
        "Create workspace",
        "Daily goal minutes",
        "Reduce motion",
        "Export data",
        "Import data",
        "Find book (Open Library)",
        "Total pages",
        "Additional options",
        "Create new shelf",
        "Create shelf",
    ]) {
        assert.ok(TEXTS.includes(TEXT), `Missing sentence-case "${TEXT}"`);
    }
});

test("waiting and overflow text ends in an ellipsis character, not three dots", () => {
    const SOURCES = [
        SHELL,
        ...sourceFiles().map((file) => readFileSync(file, "utf8")),
    ];
    for (const SOURCE of SOURCES) {
        assert.doesNotMatch(SOURCE, /[A-Za-z]\.\.\.["'`<]/u);
    }
});

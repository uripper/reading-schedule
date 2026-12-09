import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { SITE_CONTENT } from "../src/content/site-content.ts";
import { DOWNLOAD_CARDS } from "../src/content/site-download-surface.ts";
import {
    ANDROID_DOWNLOAD_URL,
    MACOS_APPLE_SILICON_DOWNLOAD_URL,
    MACOS_INTEL_DOWNLOAD_URL,
    WINDOWS_DOWNLOAD_URL,
} from "../src/content/site-urls.ts";
import { escapeHtml } from "../src/site/render-helpers.ts";
import { renderPlatformLogo } from "../src/site/render-platform-logo.ts";
import { renderRoadmapPage } from "../src/site/render-roadmap.ts";
import { renderSite } from "../src/site/render-site.ts";
import { resolveSitePage } from "../src/site/resolve-site-page.ts";

const CODEX_NON_FEATURE_SCENE_COUNT = 2;
const TESTS_DIRECTORY = path.dirname(fileURLToPath(import.meta.url));
const WEBSITE_ROOT_DIRECTORY = path.join(TESTS_DIRECTORY, "..", "..");
const WEBSITE_ICON_PATH = path.join(
    WEBSITE_ROOT_DIRECTORY,
    "public",
    "icon.ico",
);
const POSTER_STYLES_PATH = path.join(
    WEBSITE_ROOT_DIRECTORY,
    "src",
    "styles",
    "codex-posters.css",
);
const TEST_YEAR = 2026;
const WORKFLOW_CONTROL_COUNT = 3;

test("resolveSitePage defaults to landing when data-page is absent", () => {
    assert.equal(resolveSitePage(undefined), "landing");
});

test("resolveSitePage accepts supported page ids", () => {
    assert.equal(resolveSitePage("landing"), "landing");
    assert.equal(resolveSitePage("roadmap"), "roadmap");
});

test("resolveSitePage reports the invalid page id value", () => {
    assert.throws(() => {
        resolveSitePage("docs");
    }, /"docs"/);
});

test("renderPlatformLogo uses public asset urls", () => {
    assert.match(renderPlatformLogo("Linux"), /src="\/LinuxLogo\.png"/);
    assert.match(renderPlatformLogo("macOS"), /src="\/macOS\.png"/);
    assert.match(renderPlatformLogo("Windows"), /src="\/WindowsLogo\.png"/);
});

test("website ships the copied app icon asset", () => {
    assert.equal(fs.existsSync(WEBSITE_ICON_PATH), true);
});

test("windows download card uses the GitHub release installer url", () => {
    assert.equal(DOWNLOAD_CARDS.at(0)?.platform, "Windows");
    assert.equal(
        DOWNLOAD_CARDS.at(0)?.actions.at(0)?.href,
        WINDOWS_DOWNLOAD_URL,
    );
});

test("macOS download card links both supported architectures", () => {
    const MAC_OS_CARD = DOWNLOAD_CARDS.find((card) => {
        return card.platform === "macOS";
    });

    assert.ok(MAC_OS_CARD);
    assert.equal(
        MAC_OS_CARD.actions[0]?.href,
        MACOS_APPLE_SILICON_DOWNLOAD_URL,
    );
    assert.equal(MAC_OS_CARD.actions[1]?.href, MACOS_INTEL_DOWNLOAD_URL);
});

test("Android download card links the release APK", () => {
    const ANDROID_CARD = DOWNLOAD_CARDS.find((card) => {
        return card.platform === "Android";
    });

    assert.ok(ANDROID_CARD);
    assert.equal(ANDROID_CARD.actions[0]?.href, ANDROID_DOWNLOAD_URL);
    assert.match(
        ANDROID_DOWNLOAD_URL,
        /\/releases\/latest\/download\/Bartleby\.apk$/,
    );
    assert.match(renderPlatformLogo("Android"), />Android</);
});

test("downloads follow How it works as a section outside the page turns", () => {
    const LANDING_MARKUP = renderSite(SITE_CONTENT, TEST_YEAR);
    const DOWNLOAD_SECTION = LANDING_MARKUP.match(
        /<section[^>]*id="download"[^>]*>.*?<\/section>/s,
    );

    assert.ok(DOWNLOAD_SECTION);
    assert.match(DOWNLOAD_SECTION[0], /Download Bartleby for Windows/);
    assert.doesNotMatch(DOWNLOAD_SECTION[0], /data-codex-scene/);
    assert.ok(
        LANDING_MARKUP.indexOf("codex-scene--workflow") <
            LANDING_MARKUP.indexOf(DOWNLOAD_SECTION[0]),
    );
});

test("renderRoadmapPage renders alternating roadmap cards with details", () => {
    const ROADMAP_MARKUP = renderRoadmapPage(SITE_CONTENT);
    const STAGE_COUNT =
        ROADMAP_MARKUP.match(/data-roadmap-stage/g)?.length ?? 0;

    assert.match(ROADMAP_MARKUP, /roadmap-stage--left/);
    assert.match(ROADMAP_MARKUP, /roadmap-stage--right/);
    assert.match(ROADMAP_MARKUP, /Add books/);
    assert.equal(STAGE_COUNT, SITE_CONTENT.roadmap.stages.length);
});

test("landing page renders one continuous codex with every feature", () => {
    const LANDING_MARKUP = renderSite(SITE_CONTENT, TEST_YEAR);
    const SCENE_COUNT = LANDING_MARKUP.match(/data-codex-scene/g)?.length ?? 0;
    const EXPECTED_SCENE_COUNT =
        SITE_CONTENT.features.length + CODEX_NON_FEATURE_SCENE_COUNT;

    assert.equal(SCENE_COUNT, EXPECTED_SCENE_COUNT);
    assert.match(LANDING_MARKUP, /class="codex-scroll"/);
    assert.match(LANDING_MARKUP, /id="workflow"/);
    assert.match(LANDING_MARKUP, /id="download"/);
});

test("landing codex preserves feature titles and descriptions", () => {
    const LANDING_MARKUP = renderSite(SITE_CONTENT, TEST_YEAR);

    for (const FEATURE of SITE_CONTENT.features) {
        assert.equal(LANDING_MARKUP.includes(escapeHtml(FEATURE.title)), true);
        assert.equal(
            LANDING_MARKUP.includes(escapeHtml(FEATURE.description)),
            true,
        );
    }
});

test("second feature poster sizes text against its own page", () => {
    const POSTER_STYLES = fs.readFileSync(POSTER_STYLES_PATH, "utf8");

    assert.match(
        POSTER_STYLES,
        /\.codex-scene--feature-02\s*\{[^}]*container-type:\s*size;/s,
    );
    assert.match(POSTER_STYLES, /min\(15\.5cqw, 26cqh\)/);
    assert.match(POSTER_STYLES, /min\(1\.85cqw, 3\.1cqh\)/);
    assert.match(POSTER_STYLES, /clamp\(9rem, 22cqw, 12rem\)/);
    assert.match(
        POSTER_STYLES,
        /\.codex-scene--feature-02 \.codex-scene__number\s*\{[^}]*left:\s*auto;/s,
    );
});

test("workflow renders one explicit knob for each visual control", () => {
    const LANDING_MARKUP = renderSite(SITE_CONTENT, TEST_YEAR);
    const KNOB_COUNT =
        LANDING_MARKUP.match(/class="codex-workflow__knob"/g)?.length ?? 0;

    assert.equal(KNOB_COUNT, WORKFLOW_CONTROL_COUNT);
});

test("landing page links directly to the live browser demo", () => {
    const LANDING_MARKUP = renderSite(SITE_CONTENT, TEST_YEAR);
    assert.match(
        LANDING_MARKUP,
        /href="\.\/demo\.html"[^>]*>Try Bartleby<\/a>/,
    );
    assert.match(
        LANDING_MARKUP,
        /class="nav-link" href="\.\/demo\.html">Demo ↗<\/a>/,
    );
});

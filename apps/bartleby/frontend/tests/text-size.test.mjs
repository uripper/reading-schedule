/** Verifies that text is sized by the design tokens and never below 1rem. */
import assert from "node:assert/strict";
import { globSync, readFileSync } from "node:fs";
import test from "node:test";
import { fileURLToPath } from "node:url";

import {
    browser,
    layoutTest,
    measure,
    startMobileLayout,
} from "./helpers/mobile-layout-case.mjs";

const FRONTEND = fileURLToPath(new URL("../", import.meta.url));
const REPOSITORY = fileURLToPath(new URL("../../../../", import.meta.url));
const LEAST_PIXELS = 16;
const TOKENS = JSON.parse(
    readFileSync(`${FRONTEND}tokens/dtcg.tokens.json`, "utf8"),
);

/** The smallest a token's length can be: itself, or the floor of its clamp. */
function smallest(size) {
    return Number(
        /^(?:clamp\()?(?<rem>[\d.]+)rem(?:,|$)/u.exec(size)?.groups.rem,
    );
}

function sizes(group) {
    return Object.entries(group).flatMap(([key, value]) => {
        if (key === "$value") {
            return [value, group.$extensions?.compact ?? value];
        }
        return !key.startsWith("$") && typeof value === "object"
            ? sizes(value)
            : [];
    });
}

function isAllowed(value) {
    const PIXELS = [...value.matchAll(/(?<px>[\d.]+)px/gu)];
    return (
        value === "inherit" ||
        (value.includes("var(--app-font-size-") &&
            PIXELS.every(({ groups }) => Number(groups.px) >= LEAST_PIXELS))
    );
}

/** Lists the text on show that is too small to read. */
const SMALL_TEXT = `(() => {
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    const nodes = [...document.querySelectorAll('input, select, textarea')];
    while (walker.nextNode()) {
        if (walker.currentNode.data.trim()) nodes.push(walker.currentNode.parentElement);
    }
    return nodes.filter((node) => {
        const { width, height } = node.getBoundingClientRect();
        return width > 1 && height > 1 && node.checkVisibility() &&
            !node.matches('script, style, option') &&
            parseFloat(getComputedStyle(node).fontSize) < 15.99;
    }).map((node) => node.tagName + '.' + node.className);
})()`;

const WIDTHS = [320, 390, 768, 1440, 3840];

startMobileLayout();

test("no text size token is smaller than 1rem", () => {
    const SIZES = sizes(TOKENS.font.size);
    assert.ok(SIZES.length > 0);
    for (const SIZE of SIZES) {
        assert.ok(smallest(SIZE) >= 1, SIZE);
    }
});

test("stylesheets take every text size from the tokens", () => {
    const FILES = globSync(
        [
            "apps/bartleby/frontend/styles/**/*.css",
            "packages/design-system/styles/**/*.css",
            "apps/bartleby/desktop/src/**/*.css",
        ],
        { cwd: REPOSITORY },
    ).filter((file) => !file.includes("generated"));
    assert.ok(FILES.length > 0);
    const WRONG = FILES.flatMap((file) => {
        const CSS = readFileSync(`${REPOSITORY}${file}`, "utf8");
        return [
            ...CSS.matchAll(/(?<![-\w])font(?:-size)?:\s*(?<value>[^;]+);/gu),
        ]
            .map(({ groups }) => groups.value)
            .filter(
                (value) =>
                    !isAllowed(value) &&
                    !(
                        file.endsWith("foundation/base.css") &&
                        value.startsWith("calc(100% +")
                    ),
            )
            .map((value) => `${file}: ${value}`);
    });
    assert.deepEqual(WRONG, []);
});

for (const SCREEN of ["today", "books", "schedule", "stats", "settings"]) {
    layoutTest(`text on the ${SCREEN} screen is at least 16px`, async () => {
        for (const WIDTH of WIDTHS) {
            // oxlint-disable-next-line no-await-in-loop -- One page, resized in turn.
            assert.deepEqual(await measure(SCREEN, WIDTH, SMALL_TEXT), []);
        }
    });
}

layoutTest("text in dialogs is at least 16px", async () => {
    for (const WIDTH of WIDTHS) {
        // oxlint-disable-next-line no-await-in-loop -- One page, resized in turn.
        await browser.viewport(WIDTH);
        // oxlint-disable-next-line no-await-in-loop -- One page, resized in turn.
        const SMALL = await browser.evaluate(`(() => {
            return [...document.querySelectorAll('dialog')].flatMap((dialog) => {
                dialog.showModal();
                const small = ${SMALL_TEXT};
                dialog.close();
                return small;
            });
        })()`);
        assert.deepEqual(SMALL, []);
    }
});

layoutTest("a very wide window enlarges the text", async () => {
    const SIZE =
        "parseFloat(getComputedStyle(document.documentElement).fontSize)";
    assert.equal(
        await measure("today", { width: 1920, height: 1080 }, SIZE),
        16,
    );
    assert.ok(
        (await measure("today", { width: 3840, height: 2160 }, SIZE)) > 24,
    );
});

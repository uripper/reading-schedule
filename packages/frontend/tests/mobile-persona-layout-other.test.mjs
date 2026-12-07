import assert from "node:assert/strict";

import {
    box,
    browser,
    layoutTest,
    measure,
    startMobileLayout,
} from "./helpers/mobile-layout-case.mjs";

startMobileLayout();

layoutTest(
    "stats reader: KPI labels and values stay inside their cards",
    async () => {
        const RESULT = await measure(
            "stats",
            320,
            `(() => [...document.querySelectorAll('.stats-card')].every(card =>
        [...card.querySelectorAll('h2,.stats-value')].every(child =>
            child.getBoundingClientRect().right <= card.getBoundingClientRect().right + 1)))()`,
        );
        assert.equal(RESULT, true);
    },
);

layoutTest(
    "stats reader: month chart scroll does not widen the page",
    async () => {
        const RESULT = await measure(
            "stats",
            320,
            "({page:document.documentElement.scrollWidth,viewport:innerWidth})",
        );
        assert.ok(RESULT.page <= RESULT.viewport + 1, JSON.stringify(RESULT));
    },
);

layoutTest(
    "settings reader: section tabs scroll inside their own strip",
    async () => {
        const RESULT = await measure(
            "settings",
            320,
            "({strip:document.querySelector('#settingsSectionTabs').scrollWidth,visible:document.querySelector('#settingsSectionTabs').clientWidth,page:document.documentElement.scrollWidth,viewport:innerWidth})",
        );
        assert.ok(
            RESULT.strip > RESULT.visible && RESULT.page <= RESULT.viewport + 1,
            JSON.stringify(RESULT),
        );
    },
);

layoutTest(
    "settings reader: active section fits 320px without overlap",
    async () => {
        const RESULT = await measure(
            "settings",
            320,
            box(".settings-card:not([hidden])"),
        );
        assert.ok(
            RESULT.left >= 0 && RESULT.right <= 321,
            JSON.stringify(RESULT),
        );
    },
);

layoutTest(
    "screen-reader user: bottom nav exposes five named destinations",
    async () => {
        const RESULT = await measure(
            "today",
            360,
            "[...document.querySelectorAll('.mobile-nav button')].map(button => button.textContent.trim())",
        );
        assert.deepEqual(RESULT, [
            "Today",
            "Library",
            "Schedule",
            "Stats",
            "Settings",
        ]);
    },
);

layoutTest(
    "screen-reader user: carousel arrows have distinct accessible names",
    async () => {
        const RESULT = await measure(
            "today",
            360,
            "['#todayCarouselPrev','#todayCarouselNext'].map(selector=>document.querySelector(selector).getAttribute('aria-label'))",
        );
        assert.deepEqual(RESULT, ["Previous book", "Next book"]);
    },
);

layoutTest(
    "commuter: primary session action is within one viewport swipe",
    async () => {
        const RESULT = await measure(
            "today",
            { width: 360, height: 640 },
            box("#todayLogSessionBtn"),
        );
        assert.ok(RESULT.top < 1280, JSON.stringify(RESULT));
    },
);

layoutTest(
    "library organizer: first book begins in the first screen",
    async () => {
        const RESULT = await measure("books", 360, box(".book-card"));
        assert.ok(RESULT.top < 800, JSON.stringify(RESULT));
    },
);

layoutTest(
    "library organizer: a book card stays inside a 320px viewport",
    async () => {
        const RESULT = await measure("books", 320, box(".book-card"));
        assert.ok(
            RESULT.left >= 0 && RESULT.right <= 321,
            JSON.stringify(RESULT),
        );
    },
);

layoutTest(
    "library organizer: filter inputs retain 48px touch targets",
    async () => {
        const RESULT = await measure(
            "books",
            320,
            box(".books-control-select"),
        );
        assert.ok(RESULT.height >= 48, JSON.stringify(RESULT));
    },
);

layoutTest(
    "large-text reader: header controls remain within viewport at 200%",
    async () => {
        const RESULT = await measure(
            "today",
            320,
            `(() => {
        document.documentElement.style.fontSize = '200%';
        const controls = [...document.querySelectorAll('.neo-header-actions > *')];
        return controls.every(control => control.getBoundingClientRect().right <= innerWidth + 1);
    })()`,
        );
        await browser.evaluate("document.documentElement.style.fontSize = ''");
        assert.equal(RESULT, true);
    },
);

layoutTest(
    "large-text reader: library card has no page overflow at 200%",
    async () => {
        const RESULT = await measure(
            "books",
            320,
            `(() => {
        document.documentElement.style.fontSize = '200%';
        return document.documentElement.scrollWidth <= innerWidth + 1;
    })()`,
        );
        await browser.evaluate("document.documentElement.style.fontSize = ''");
        assert.equal(RESULT, true);
    },
);

layoutTest(
    "large-text reader: Settings has no page overflow at 200%",
    async () => {
        const RESULT = await measure(
            "settings",
            320,
            `(() => {
        document.documentElement.style.fontSize = '200%';
        return document.documentElement.scrollWidth <= innerWidth + 1;
    })()`,
        );
        await browser.evaluate("document.documentElement.style.fontSize = ''");
        assert.equal(RESULT, true);
    },
);

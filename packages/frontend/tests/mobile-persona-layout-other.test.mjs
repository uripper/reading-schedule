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
    "stats reader: labels and values stay inside their columns",
    async () => {
        const RESULT = await measure(
            "stats",
            320,
            `(() => [...document.querySelectorAll('.stats-figure')].every(card =>
        [...card.querySelectorAll('h2,.stats-value,.stats-note')].every(child =>
            child.getBoundingClientRect().right <= card.getBoundingClientRect().right + 1)))()`,
        );
        assert.equal(RESULT, true);
    },
);

layoutTest(
    "stats reader: the finish timeline does not widen the page",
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
            box(".settings-section:not([hidden])"),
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
        const controls = [...document.querySelectorAll('.header-actions > *')];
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

layoutTest(
    "library organizer: the collections search is a full touch target",
    async () => {
        const RESULT = await measure(
            "books",
            360,
            `(() => {
                document.querySelector('#tab-books').insertAdjacentHTML('beforeend',
                    '<div class="combobox-field"><input id="bookCollectionInput"></div>');
                const height = document.querySelector('#bookCollectionInput')
                    .getBoundingClientRect().height;
                document.querySelector('#tab-books > .combobox-field').remove();
                return height;
            })()`,
        );
        assert.ok(RESULT >= 44, String(RESULT));
    },
);

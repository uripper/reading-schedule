import assert from "node:assert/strict";

import {
    box,
    browser,
    layoutTest,
    measure,
    startMobileLayout,
} from "./helpers/mobile-layout-case.mjs";

startMobileLayout();

for (const WIDTH of [320, 360, 480]) {
    layoutTest(
        `commuter: Today has no page-wide horizontal overflow at ${WIDTH}px`,
        async () => {
            const RESULT = await measure(
                "today",
                WIDTH,
                "({page:document.documentElement.scrollWidth,viewport:innerWidth})",
            );
            assert.ok(
                RESULT.page <= RESULT.viewport + 1,
                JSON.stringify(RESULT),
            );
        },
    );
}

layoutTest(
    "commuter: bottom navigation stays fixed while Today scrolls",
    async () => {
        const RESULT = await measure(
            "today",
            360,
            `(() => {
        scrollTo(0, 500);
        const r = document.querySelector('.mobile-nav').getBoundingClientRect();
        return {bottom:r.bottom,viewport:innerHeight};
    })()`,
        );
        assert.ok(
            Math.abs(RESULT.bottom - RESULT.viewport) <= 1,
            JSON.stringify(RESULT),
        );
    },
);

layoutTest(
    "multi-book reader: selected cover occupies at least half the phone width",
    async () => {
        const RESULT = await measure(
            "today",
            360,
            box(".today-carousel-item.is-selected"),
        );
        assert.ok(RESULT.width >= 180, JSON.stringify(RESULT));
    },
);

layoutTest(
    "multi-book reader: long selected title stays inside viewport",
    async () => {
        const RESULT = await measure("today", 320, box("#todayActiveBookBar"));
        assert.ok(
            RESULT.left >= 0 && RESULT.right <= 321,
            JSON.stringify(RESULT),
        );
    },
);

layoutTest(
    "library organizer: search appears before the first book",
    async () => {
        const RESULT = await measure(
            "books",
            360,
            "({search:document.querySelector('.books-control-search').getBoundingClientRect().bottom,book:document.querySelector('.book-card').getBoundingClientRect().top})",
        );
        assert.ok(RESULT.search < RESULT.book, JSON.stringify(RESULT));
    },
);

layoutTest(
    "library organizer: filters scroll inside their own strip",
    async () => {
        const RESULT = await measure(
            "books",
            320,
            "({strip:document.querySelector('.books-secondary-controls').scrollWidth,visible:document.querySelector('.books-secondary-controls').clientWidth,page:document.documentElement.scrollWidth,viewport:innerWidth})",
        );
        assert.ok(
            RESULT.strip > RESULT.visible && RESULT.page <= RESULT.viewport + 1,
            JSON.stringify(RESULT),
        );
    },
);

layoutTest(
    "large-text reader: nav labels stay within their buttons at 200% text",
    async () => {
        const RESULT = await measure(
            "today",
            360,
            `(() => {
        document.documentElement.style.fontSize = '200%';
        return [...document.querySelectorAll('.mobile-tab')].every(button =>
            button.scrollWidth <= button.clientWidth + 1 &&
            button.scrollHeight <= button.clientHeight + 1);
    })()`,
        );
        assert.equal(RESULT, true);
        await browser.evaluate("document.documentElement.style.fontSize = ''");
    },
);

layoutTest(
    "large-text reader: Today progress fields do not overlap",
    async () => {
        const RESULT = await measure(
            "today",
            320,
            "[...document.querySelectorAll('.today-progress-chip')].map(chip => {const r=chip.getBoundingClientRect();return {left:r.left,right:r.right}})",
        );
        assert.ok(RESULT[0].right <= RESULT[1].left, JSON.stringify(RESULT));
    },
);

layoutTest(
    "month planner: every calendar day retains a 48px target at 320px",
    async () => {
        const RESULT = await measure("schedule", 320, box(".day"));
        assert.ok(
            RESULT.width >= 48 && RESULT.height >= 48,
            JSON.stringify(RESULT),
        );
    },
);

layoutTest(
    "month planner: calendar scrolls internally without page overflow",
    async () => {
        const RESULT = await measure(
            "schedule",
            320,
            "({calendar:document.querySelector('#calendar').scrollWidth,visible:document.querySelector('#calendar').clientWidth,page:document.documentElement.scrollWidth,viewport:innerWidth})",
        );
        assert.ok(
            RESULT.calendar > RESULT.visible &&
                RESULT.page <= RESULT.viewport + 1,
            JSON.stringify(RESULT),
        );
    },
);

layoutTest(
    "several sessions: day count is readable within its cell",
    async () => {
        const RESULT = await measure(
            "schedule",
            360,
            "({cell:document.querySelector('.day').getBoundingClientRect().width,count:document.querySelector('.day-event-count').getBoundingClientRect().width})",
        );
        assert.ok(RESULT.count <= RESULT.cell, JSON.stringify(RESULT));
    },
);

layoutTest(
    "several sessions: selected-day details stay inside the phone",
    async () => {
        const RESULT = await measure(
            "schedule",
            320,
            box("#calendarDayDetails"),
        );
        assert.ok(
            RESULT.left >= 0 && RESULT.right <= 321,
            JSON.stringify(RESULT),
        );
    },
);

layoutTest(
    "goal reader: three header metrics fit without page overflow",
    async () => {
        const RESULT = await measure(
            "today",
            320,
            "({metrics:[...document.querySelectorAll('.neo-metric')].map(el=>el.getBoundingClientRect().right),page:document.documentElement.scrollWidth,viewport:innerWidth})",
        );
        assert.ok(
            RESULT.metrics.every((right) => right <= 321) &&
                RESULT.page <= RESULT.viewport + 1,
            JSON.stringify(RESULT),
        );
    },
);

layoutTest(
    "goal reader: selected book begins in first 360x640 screen",
    async () => {
        const RESULT = await measure(
            "today",
            { width: 360, height: 640 },
            box(".today-carousel-item.is-selected"),
        );
        assert.ok(RESULT.top >= 0 && RESULT.top < 640, JSON.stringify(RESULT));
    },
);

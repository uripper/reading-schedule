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
    "multi-book reader: the selected cover is whole on the first screen",
    async () => {
        const RESULT = await measure(
            "today",
            { width: 360, height: 640 },
            box("#todayStageCover > .cover"),
        );
        assert.ok(
            RESULT.width >= 72 && RESULT.bottom <= 640 - 64,
            JSON.stringify(RESULT),
        );
    },
);

layoutTest(
    "multi-book reader: long selected title stays inside viewport",
    async () => {
        const RESULT = await measure("today", 320, box("#todayBookTitle"));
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
            "[...document.querySelectorAll('.today-measures > *')].map(chip => {const r=chip.getBoundingClientRect();return {left:r.left,right:r.right}})",
        );
        assert.ok(RESULT[0].right <= RESULT[1].left, JSON.stringify(RESULT));
    },
);

/** Boxes of the Today fields, with the focus panel showing a book. */
const TODAY_FIELD_BOXES = `(() => {
        document.querySelector('#todayFocusPanel').classList.remove('is-empty');
        const rect = (node) => {const r = node.getBoundingClientRect(); return {left:r.left, top:r.top, bottom:r.bottom};};
        const PLANNED = document.querySelector('.today-planned');
        return {
            fields: [...document.querySelectorAll('.today-measures > *')].map(rect),
            plannedLabel: rect(PLANNED.firstElementChild),
            plannedValue: rect(PLANNED.querySelector('.field-figure')),
        };
    })()`;

layoutTest(
    "desktop reader: Planned time, Page reached, and Estimated to reach share one row, each value under its label",
    async () => {
        const RESULT = await measure("today", 1400, TODAY_FIELD_BOXES);
        const [PLANNED, PAGE, ESTIMATE] = RESULT.fields;
        const DETAILS = JSON.stringify(RESULT);
        assert.equal(RESULT.fields.length, 3, DETAILS);
        assert.ok(Math.abs(PLANNED.top - PAGE.top) <= 1, DETAILS);
        assert.ok(Math.abs(PAGE.top - ESTIMATE.top) <= 1, DETAILS);
        assert.ok(
            PLANNED.left < PAGE.left && PAGE.left < ESTIMATE.left,
            DETAILS,
        );
        assert.ok(
            Math.abs(RESULT.plannedValue.left - RESULT.plannedLabel.left) <= 1,
            DETAILS,
        );
        assert.ok(
            RESULT.plannedValue.top >= RESULT.plannedLabel.bottom,
            DETAILS,
        );
    },
);

layoutTest(
    "month planner: every calendar day retains a 44px target at 320px",
    async () => {
        const RESULT = await measure("schedule", 320, box(".day"));
        assert.ok(
            RESULT.width >= 44 && RESULT.height >= 44,
            JSON.stringify(RESULT),
        );
    },
);

layoutTest(
    "month planner: the whole week and a long date fit the phone",
    async () => {
        const RESULT = await measure(
            "schedule",
            320,
            "({calendar:document.querySelector('#calendar').scrollWidth,visible:document.querySelector('#calendar').clientWidth,next:document.querySelector('#calendarNextDayBtn').getBoundingClientRect().right,page:document.documentElement.scrollWidth,viewport:innerWidth})",
        );
        assert.ok(
            RESULT.calendar <= RESULT.visible &&
                RESULT.next <= RESULT.viewport &&
                RESULT.page <= RESULT.viewport + 1,
            JSON.stringify(RESULT),
        );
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
    "goal reader: the heading metrics fit without page overflow",
    async () => {
        const RESULT = await measure(
            "today",
            320,
            "({metrics:[...document.querySelectorAll('.today-metrics > *')].map(el=>el.getBoundingClientRect().right),page:document.documentElement.scrollWidth,viewport:innerWidth})",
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
            box("#todayBookTitle"),
        );
        assert.ok(RESULT.top >= 0 && RESULT.top < 640, JSON.stringify(RESULT));
    },
);

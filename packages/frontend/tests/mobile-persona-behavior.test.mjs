import assert from "node:assert/strict";
import test from "node:test";

import { bindCarouselNavigation } from "../dist/renderer/app/today/today_carousel_track.js";
import { groupRowsByDate } from "../dist/renderer/calendar/data.js";
import { createDayButton } from "../dist/renderer/calendar/month_day_button.js";
import {
    moveSelectionBy,
    selectDate,
} from "../dist/renderer/calendar/selection.js";
import { createCalendarRuntimeState } from "../dist/renderer/calendar/state_runtime.js";
import { shiftedDayKey } from "../dist/renderer/calendar/utils.js";
import { installFakeDom } from "./helpers/fake-dom.mjs";

function withDom(run) {
    const DOM = installFakeDom();
    try {
        run(DOM);
    } finally {
        DOM.restore();
    }
}

function carouselFixture(
    dom,
    selectedBookId,
    books = [{ bookId: "first" }, { bookId: "second" }, { bookId: "third" }],
) {
    const ARTWORK = dom.createElement("div", "todayArtwork");
    const TRACK = dom.createElement("div", "todayCarouselTrack");
    dom.document.body.append(ARTWORK, TRACK);
    const MODEL = {
        books,
        selectedBookId,
    };
    const selected = [];
    const selectBook = (bookId) => {
        selected.push(bookId);
        MODEL.selectedBookId = bookId;
        bindCarouselNavigation(MODEL, selectBook);
    };
    bindCarouselNavigation(MODEL, selectBook);
    const press = (key) =>
        TRACK.onkeydown({ key, preventDefault: () => undefined });
    const swipe = (across, down = 0, pointerType = "touch") => {
        ARTWORK.onpointerdown({ clientX: 0, clientY: 0, pointerType });
        ARTWORK.onpointerup({ clientX: across, clientY: down });
    };
    return {
        next: () => press("ArrowRight"),
        previous: () => press("ArrowLeft"),
        selected,
        swipe,
    };
}

test("multi-book reader: next arrow selects the adjacent book", () => {
    withDom((dom) => {
        const CAROUSEL = carouselFixture(dom, "first");
        CAROUSEL.next();
        assert.deepEqual(CAROUSEL.selected, ["second"]);
    });
});

test("multi-book reader: previous arrow selects the adjacent book", () => {
    withDom((dom) => {
        const CAROUSEL = carouselFixture(dom, "second");
        CAROUSEL.previous();
        assert.deepEqual(CAROUSEL.selected, ["first"]);
    });
});

test("multi-book reader: arrows wrap between the first and last books", () => {
    withDom((dom) => {
        const FIRST = carouselFixture(dom, "first");
        FIRST.previous();
        assert.deepEqual(FIRST.selected, ["third"]);
    });
    withDom((dom) => {
        const LAST = carouselFixture(dom, "third");
        LAST.next();
        assert.deepEqual(LAST.selected, ["first"]);
    });
});

test("multi-book reader: a 50-book day wraps from near the end to the first book", () => {
    withDom((dom) => {
        const BOOKS = Array.from({ length: 50 }, (_, index) => ({
            bookId: `book-${index}`,
        }));
        const CAROUSEL = carouselFixture(dom, "book-48", BOOKS);
        CAROUSEL.next();
        CAROUSEL.next();
        assert.deepEqual(CAROUSEL.selected, ["book-49", "book-0"]);
    });
});

test("multi-book reader: swiping the artwork moves between books", () => {
    withDom((dom) => {
        const CAROUSEL = carouselFixture(dom, "first");
        CAROUSEL.swipe(-120);
        CAROUSEL.swipe(120);
        assert.deepEqual(CAROUSEL.selected, ["second", "first"]);
    });
});

test("multi-book reader: scrolling past the artwork keeps the book", () => {
    withDom((dom) => {
        const CAROUSEL = carouselFixture(dom, "first");
        CAROUSEL.swipe(-60, -200);
        CAROUSEL.swipe(-10);
        CAROUSEL.swipe(-120, 0, "mouse");
        assert.deepEqual(CAROUSEL.selected, []);
    });
});

test("month planner: selecting a date updates the selected-day state", () => {
    const STATE = createCalendarRuntimeState();
    let renders = 0;
    selectDate({
        dateKey: "2026-12-07",
        state: STATE,
        renderMonth: () => {
            renders += 1;
        },
    });
    assert.equal(STATE.selectedDate, "2026-12-07");
    assert.equal(STATE.expectedFinishHighlightDate, "2026-12-07");
    assert.equal(renders, 1);
});

test("month planner: repeating a date selection keeps its details", () => {
    const STATE = createCalendarRuntimeState();
    const ARGS = {
        dateKey: "2026-12-07",
        state: STATE,
        renderMonth: () => undefined,
    };
    selectDate(ARGS);
    selectDate(ARGS);
    assert.equal(STATE.selectedDate, "2026-12-07");
});

test("month planner: keyboard movement stops at last available date", () => {
    const STATE = createCalendarRuntimeState();
    STATE.monthCellKeys = ["2026-12-01", "2026-12-02"];
    const selected = [];
    moveSelectionBy({
        currentIndex: 1,
        delta: 7,
        state: STATE,
        selectDateWithOptions: (dateKey, options) =>
            selected.push([dateKey, options]),
    });
    assert.deepEqual(selected, [["2026-12-02", { focus: true }]]);
});

test("month planner: selecting a day of another month turns to that month", () => {
    const STATE = createCalendarRuntimeState();
    STATE.months = ["2026-11", "2026-12", "2027-01"];
    selectDate({
        dateKey: "2027-01-02",
        state: STATE,
        renderMonth: () => undefined,
    });
    assert.equal(STATE.index, 2);
});

test("day planner: stepping by a day crosses months and years", () => {
    assert.equal(shiftedDayKey("2026-12-31", 1), "2027-01-01");
    assert.equal(shiftedDayKey("2026-03-01", -1), "2026-02-28");
});

function dayRows() {
    return [
        { date: "2026-12-07", title: "First", finish: false },
        { date: "2026-12-07", title: "Second", finish: true },
        { date: "2026-12-07", title: "Third", finish: false },
        { date: "2026-12-08", title: "Tomorrow", finish: false },
    ];
}

test("several sessions: all sessions remain grouped under their day", () => {
    const GROUPED = groupRowsByDate(dayRows());
    assert.equal(GROUPED["2026-12-07"].length, 3);
    assert.equal(GROUPED["2026-12-08"].length, 1);
});

test("several sessions: the month cell announces the full count", () => {
    withDom(() => {
        const DATE = new Date(2026, 11, 7);
        const BUTTON = createDayButton({
            date: DATE,
            firstDate: DATE,
            keyForDay: "2026-12-07",
            marks: { hasDeadline: false, isDayOff: false, isDone: false },
            rows: dayRows().slice(0, 3),
            selectedDate: "2026-12-07",
            todayKey: "2026-12-07",
        });
        assert.ok(
            BUTTON.children.some((child) => child.textContent === "3 planned"),
        );
    });
});

test("several sessions: a finishing book sorts first without losing others", () => {
    const GROUPED = groupRowsByDate(dayRows());
    assert.deepEqual(
        GROUPED["2026-12-07"].map((row) => row.title),
        ["Second", "First", "Third"],
    );
});

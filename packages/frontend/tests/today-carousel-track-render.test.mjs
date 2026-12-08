import assert from "node:assert/strict";
import test from "node:test";

import { renderTodayStage } from "../dist/renderer/app/today/today-stage.js";
import { renderTrackState } from "../dist/renderer/app/today/today_carousel_track_render.js";
import { installFakeDom } from "./helpers/fake-dom.mjs";

const NOOP = () => undefined;

function withFakeAnimationFrame(work) {
    const ORIGINAL_REQUEST_ANIMATION_FRAME = globalThis.requestAnimationFrame;
    globalThis.requestAnimationFrame = (callback) => {
        callback(0);
        return 1;
    };
    try {
        work();
    } finally {
        globalThis.requestAnimationFrame = ORIGINAL_REQUEST_ANIMATION_FRAME;
    }
}

function baseTrackBook(overrides = {}) {
    return {
        artwork: { author: "Author", pagesTotal: 300, title: "Book 1" },
        author: "Author",
        bookId: "book-1",
        coverSrc: "",
        sessions: [],
        targetRow: { minutes: 15 },
        title: "Book 1",
        ...overrides,
    };
}

test("renderTrackState offers only the Add Book tile when Today has no books", () => {
    const DOM = installFakeDom();
    try {
        withFakeAnimationFrame(() => {
            const TRACK = DOM.createElement("div", "todayCarouselTrack");
            DOM.document.body.append(TRACK);

            renderTrackState(
                {
                    active: null,
                    books: [],
                    selectedBookId: "",
                },
                NOOP,
                NOOP,
            );

            assert.equal(TRACK.children.length, 1);
            const ADD_BOOK = TRACK.children[0];
            assert.equal(
                ADD_BOOK.getAttribute("aria-label"),
                "Add book to Today",
            );
            assert.equal(ADD_BOOK.children.at(-1).textContent, "Add Book");
        });
    } finally {
        DOM.restore();
    }
});

test("renderTrackState appends the Add Book tile after scheduled covers", () => {
    const DOM = installFakeDom();
    try {
        withFakeAnimationFrame(() => {
            const TRACK = DOM.createElement("div", "todayCarouselTrack");
            DOM.document.body.append(TRACK);
            let addBookCalls = 0;

            renderTrackState(
                {
                    active: null,
                    books: [baseTrackBook()],
                    selectedBookId: "book-1",
                },
                NOOP,
                () => {
                    addBookCalls += 1;
                },
            );

            assert.equal(TRACK.children.length, 2);
            const [COVER, ADD_BOOK] = TRACK.children;
            assert.ok(COVER.classList.contains("is-selected"));
            assert.ok(ADD_BOOK.classList.contains("itinerary-add"));
            ADD_BOOK.click();
            assert.equal(addBookCalls, 1);
        });
    } finally {
        DOM.restore();
    }
});

function renderBooks(books) {
    renderTrackState({ active: null, books, selectedBookId: "book-1" }, NOOP);
}

test("changed minutes redraw an item without replacing it", () => {
    const DOM = installFakeDom();
    try {
        withFakeAnimationFrame(() => {
            const TRACK = DOM.createElement("div", "todayCarouselTrack");
            DOM.document.body.append(TRACK);
            renderBooks([baseTrackBook()]);
            const [ITEM] = TRACK.children;
            const MINUTES = () => ITEM.children[1].children[2].textContent;
            assert.equal(MINUTES(), "15 min");

            renderBooks([baseTrackBook({ targetRow: { minutes: 25 } })]);
            assert.equal(TRACK.children[0], ITEM);
            assert.equal(MINUTES(), "25 min");
        });
    } finally {
        DOM.restore();
    }
});

/** Collects every image the document makes, so a test can load it. */
function recordImages(document) {
    const IMAGES = [];
    const CREATE = document.createElement.bind(document);
    document.createElement = (tag) => {
        const NODE = CREATE(tag);
        if (tag === "img") {
            IMAGES.push(NODE);
        }
        return NODE;
    };
    return IMAGES;
}

test("the stage loads the selected cover eagerly at high priority", () => {
    const DOM = installFakeDom();
    try {
        const HOLDER = DOM.createElement("div", "todayStageCover");
        DOM.document.body.append(HOLDER);
        const IMAGES = recordImages(DOM.document);
        renderTodayStage({
            book: baseTrackBook({ coverSrc: "cover-1.jpg" }),
            pagesTotal: 300,
        });
        const [IMAGE] = IMAGES;
        IMAGE.dispatch("load");
        assert.equal(HOLDER.children[0].children[0], IMAGE);
        assert.equal(IMAGE.loading, "eager");
        assert.equal(IMAGE.fetchPriority, "high");
    } finally {
        DOM.restore();
    }
});

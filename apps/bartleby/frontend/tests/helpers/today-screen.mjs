/** Draws Today from a plan in the fake DOM and records what it saves. */
import { updateTodayDashboard } from "../../dist/renderer/app/today/today.js";
import { configureTodayInteractions } from "../../dist/renderer/app/today/today_carousel_render.js";
import { resetTodayCarouselUiState } from "../../dist/renderer/app/today/today_carousel_state.js";
import { sessionKeyFor } from "../../dist/renderer/calendar/utils.js";
import { todayKey } from "../../dist/renderer/sessions/utils.js";
import { installFakeDom } from "./fake-dom.mjs";

const NOOP = () => undefined;

function book(bookId) {
    return {
        author: `${bookId} author`,
        book_id: bookId,
        cover_local_path: "",
        cover_url: `https://covers.example/${bookId}.jpg`,
        pages_read: 10,
        pages_total: 100,
        progress_percent: 10,
        title: `${bookId} title`,
        words_per_page: 100,
    };
}

function row(bookId) {
    return {
        book_id: bookId,
        date: todayKey(),
        minutes: 15,
        session_index: 0,
        title: `${bookId} title`,
        words_planned: 1500,
    };
}

function swapFrame(context) {
    const FRAME = globalThis.requestAnimationFrame;
    globalThis.requestAnimationFrame = () => 0;
    context.after(() => {
        globalThis.requestAnimationFrame = FRAME;
    });
}

/** Loads images as they are handed out, as covers already seen would. */
function loadImages(document) {
    const CREATE = document.createElement.bind(document);
    const IMAGES = [];
    document.createElement = (tag) => {
        const NODE = CREATE(tag);
        if (tag === "img") {
            IMAGES.push(NODE);
        }
        return NODE;
    };
    return () => {
        for (const IMAGE of IMAGES.splice(0)) {
            IMAGE.naturalWidth = 300;
            IMAGE.naturalHeight = 450;
            IMAGE.dispatch("load");
        }
    };
}

/** Makes every element the shell would provide available by id. */
function installShell(context) {
    const DOM = installFakeDom();
    context.after(() => {
        resetTodayCarouselUiState();
        DOM.restore();
    });
    swapFrame(context);
    const FIND = DOM.document.getElementById.bind(DOM.document);
    DOM.document.getElementById = (id) =>
        FIND(id) ?? DOM.createElement("div", id);
    return DOM.document;
}

function dashboard(bookIds, completedIds) {
    const ROWS = bookIds.map(row);
    const COMPLETED = ROWS.filter((item) =>
        completedIds.includes(item.book_id),
    );
    return {
        books: bookIds.map(book),
        defaultDailyGoalMinutes: 30,
        featureFlags: { gamificationEnabled: true },
        lastResult: { created_at: "", schedule: ROWS, summary: null },
        otherWorkspacesMinutes: new Map(),
        preferences: { dailyGoalMinutes: 30 },
        scheduleCompletions: Object.fromEntries(
            COMPLETED.map((item) => [sessionKeyFor(item), true]),
        ),
        sessions: [],
    };
}

function interactions(savedMinutes, rerender) {
    return {
        listSessionBooks: () => [],
        onManualSessionAdded: NOOP,
        onReplanToday: NOOP,
        onSessionCompletionChanged: NOOP,
        onSessionMinutesUpdated: ({ minutes }) => {
            savedMinutes.push(minutes);
            return true;
        },
        onSessionProgressUpdated: NOOP,
        onSessionRemoved: NOOP,
        rerender,
        rerenderToday: rerender,
        setStatus: NOOP,
    };
}

/** Opens Today with one session for each book. */
export function openToday(context, bookIds) {
    const DOCUMENT = installShell(context);
    resetTodayCarouselUiState();
    const SAVED_MINUTES = [];
    const load = loadImages(DOCUMENT);
    const draw = (completedIds = []) => {
        updateTodayDashboard(dashboard(bookIds, completedIds));
        load();
    };
    configureTodayInteractions(interactions(SAVED_MINUTES, () => draw()));
    draw();
    return {
        draw,
        find: (id) => DOCUMENT.getElementById(id),
        savedMinutes: SAVED_MINUTES,
    };
}

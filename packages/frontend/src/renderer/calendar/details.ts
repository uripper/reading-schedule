/** Renders the selected day: what ends on it, its sessions, and a book to add. */
import type {
    CalendarDetailsState,
    CalendarRowWithFinish,
    CompletedBookRow,
    DetailInteractionHandlers,
} from "../../types/types.ts";
import { el } from "../dom.ts";
import { deadlineTitlesByDate } from "./day-marks.ts";
import { dayNotesBlock } from "./day-notes.ts";
import { dayMode } from "./details_day.ts";
import {
    buildSessionItemsForMode,
    DEFAULT_DETAILS_ITEM_BUILDERS,
} from "./details_items_for_mode.ts";
import { buildManualSessionAddPanel } from "./details_manual_add.ts";
import { emptyMessageForMode, rowsForMode } from "./details_render_helpers.ts";
import { uniqueFinishedTitles } from "./finished_books.ts";

interface DayDetailsArgs {
    /** Books finished on the selected day. */
    readonly completedRows: CompletedBookRow[];
    readonly interactionHandlers: DetailInteractionHandlers;
    rerenderDetails(this: void): void;
    readonly state: CalendarDetailsState;
}

type DayArgs = DayDetailsArgs & {
    readonly mode: ReturnType<typeof dayMode>;
    readonly rows: CalendarRowWithFinish[];
};

function notesNodes(args: DayArgs): HTMLElement[] {
    const FINISHED_IDS = new Set(args.completedRows.map((row) => row.book_id));
    const EXPECTED = args.rows
        .filter((row) => row.finish && !FINISHED_IDS.has(row.book_id))
        .map((row) => row.title);
    const DEADLINES = deadlineTitlesByDate(args.interactionHandlers);
    return dayNotesBlock({
        deadlines: DEADLINES.get(args.state.selectedDate) ?? [],
        expected: [...new Set(EXPECTED)],
        finished: uniqueFinishedTitles(args.completedRows),
    });
}

function sessionsNode(args: DayArgs): HTMLElement {
    if (args.rows.length === 0) {
        const EMPTY = document.createElement("p");
        EMPTY.className = "empty";
        EMPTY.textContent = emptyMessageForMode(args.mode);
        return EMPTY;
    }
    const LIST = document.createElement("div");
    LIST.className = "item-grid day-sessions";
    LIST.append(
        ...buildSessionItemsForMode({
            builders: DEFAULT_DETAILS_ITEM_BUILDERS,
            interactionHandlers: args.interactionHandlers,
            mode: args.mode,
            rerenderDetails: args.rerenderDetails,
            rows: args.rows,
            state: args.state,
        }),
    );
    return LIST;
}

function addPanel(args: DayArgs): HTMLElement {
    const FIRST = args.rows[0];
    return buildManualSessionAddPanel({
        dateKey: args.state.selectedDate,
        defaultBookId: FIRST?.book_id ?? "",
        defaultMinutes: FIRST?.minutes,
        existingBookIds: args.rows.map((row) => row.book_id),
        interactionHandlers: args.interactionHandlers,
        mode: args.mode,
        rerenderDetails: args.rerenderDetails,
    });
}

/** Renders the selected day and the action that adds a book to it. */
export function renderCalendarDetails(args: DayDetailsArgs): void {
    const { interactionHandlers, state } = args;
    const CALENDAR_STATE = state;
    const MODE = dayMode(state.selectedDate);
    const DAY = {
        ...args,
        mode: MODE,
        rows: rowsForMode(
            state.dates[state.selectedDate] ?? [],
            MODE,
            interactionHandlers,
        ),
    };
    el("calendarDayDetails").replaceChildren(
        ...notesNodes(DAY),
        sessionsNode(DAY),
    );
    el("calendarDayAdd").replaceChildren(addPanel(DAY));
    CALENDAR_STATE.expectedFinishHighlightDate = "";
}

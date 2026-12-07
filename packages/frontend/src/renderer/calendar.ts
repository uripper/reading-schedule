import type {
    CalendarHandlers,
    CompletedBookRow,
    PlannerScheduleRow,
} from "../types/types.ts";
import { renderDayControls } from "./calendar/day-controls.ts";
import { dayMarksLookup } from "./calendar/day-marks.ts";
import { closeAfterPick, closeDayPicker } from "./calendar/day-picker.ts";
import { renderCalendarDetails } from "./calendar/details.ts";
import { showEmptyLandscape } from "./calendar/empty-landscape.ts";
import { buildCompletedBookRowsByDate } from "./calendar/finished_books.ts";
import { renderCalendarMonth } from "./calendar/month.ts";
import { refreshDerivedRows } from "./calendar/render-runtime.ts";
import {
    applyTodayFocus,
    indexForMonth,
    monthKeyForDateKey,
    moveSelectionBy,
    selectDate,
} from "./calendar/selection.ts";
import {
    createCalendarRuntimeState,
    mergeCalendarHandlers,
} from "./calendar/state_runtime.ts";
import { el } from "./dom.ts";

const STATE = createCalendarRuntimeState();
let interactionHandlers: CalendarHandlers = mergeCalendarHandlers({});

function completedBookRowsByDate(): Record<string, CompletedBookRow[]> {
    return buildCompletedBookRowsByDate(
        interactionHandlers.listSessionBooks(),
        (bookId) => interactionHandlers.getBookById(bookId),
    );
}

function selectDay(dateKey: string, options?: { focus?: boolean }): void {
    selectDate({ dateKey, options, renderMonth: renderDay, state: STATE });
}

function pickDay(dateKey: string, options?: { focus?: boolean }): void {
    if (options?.focus !== true) {
        closeAfterPick();
    }
    selectDay(dateKey, options);
}

function renderMonth(): void {
    const COMPLETED_ROWS = completedBookRowsByDate();
    renderCalendarMonth(STATE, {
        completedBookRowsForDate: (dateKey) => COMPLETED_ROWS[dateKey] ?? [],
        dayMarks: dayMarksLookup(STATE.dates, interactionHandlers),
        moveSelectionBy: (delta, currentIndex) => {
            moveSelectionBy({
                currentIndex,
                delta,
                selectDateWithOptions: pickDay,
                state: STATE,
            });
        },
        selectDate: pickDay,
    });
}

/** Turns the month to the day on show before it opens. */
function showSelectedMonth(): void {
    STATE.index = indexForMonth(
        STATE.months,
        monthKeyForDateKey(STATE.selectedDate),
    );
    renderMonth();
}

function renderDayControlsView(dateKey: string | null): void {
    renderDayControls({
        dateKey,
        onPickerOpen: showSelectedMonth,
        selectDate: selectDay,
    });
}

function renderEmptySchedule(): void {
    closeDayPicker();
    renderDayControlsView(null);
    el("calendarDayAdd").replaceChildren();
    showEmptyLandscape(el("calendarDayDetails"), "No schedule yet.");
}

/** Renders the selected day and the month behind its date. */
function renderDay(): void {
    refreshDerivedRows(STATE, interactionHandlers.isSessionCompleted);
    renderMonth();
    if (STATE.months.length === 0) {
        renderEmptySchedule();
        return;
    }
    renderDayControlsView(STATE.selectedDate);
    renderCalendarDetails({
        completedRows: completedBookRowsByDate()[STATE.selectedDate] ?? [],
        interactionHandlers,
        rerenderDetails: renderDay,
        state: STATE,
    });
}

/**
 * Renders full calendar from schedule rows and per-book totals.
 * @param rows - Planner schedule rows.
 * @param totals - Book totals keyed by `book_id`.
 */
export function renderCalendar(
    rows: PlannerScheduleRow[],
    totals: Record<string, number>,
): void {
    const PREVIOUS_MONTH_KEY = STATE.months[STATE.index] ?? "";
    STATE.rawRows = [...rows];
    STATE.totalsByBookId = { ...totals };
    refreshDerivedRows(STATE, interactionHandlers.isSessionCompleted);
    STATE.index = Math.max(0, STATE.months.indexOf(PREVIOUS_MONTH_KEY));
    STATE.expectedFinishHighlightDate = "";
    if (STATE.selectedDate === "") {
        applyTodayFocus(STATE);
    }
    renderDay();
}

/** Shows today on the Schedule. */
export function focusCalendarToday(): void {
    if (!STATE.months.length) {
        return;
    }
    applyTodayFocus(STATE);
    renderDay();
}

/**
 * Shows a specific day on the Schedule.
 * @param dateKey - Day key in `YYYY-MM-DD` format.
 */
export function focusCalendarDate(dateKey: string): void {
    if (!STATE.months.length) {
        return;
    }
    selectDay(dateKey);
}

/**
 * Configures interaction callbacks used by calendar details and actions.
 * @param handlers - Partial interaction handler overrides.
 */
export function configureCalendarInteractions(
    handlers: Partial<CalendarHandlers> = {},
): void {
    interactionHandlers = mergeCalendarHandlers(handlers);
}

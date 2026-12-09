/** Renders the month that the Schedule's date opens. */
import type { CalendarState, MonthActions } from "../../types/types.ts";
import { el } from "../dom.ts";
import { CALENDAR_COLUMN_COUNT } from "./constants.ts";
import { mergeDisplayRows } from "./month-rows.ts";
import { createDayButton, createWeekdayHeader } from "./month_day_button.ts";
import { handleDayKeydown } from "./month_keyboard.ts";
import { todayDateKey } from "./selection.ts";
import { dayKey, monthCells, monthLabel } from "./utils.ts";

function monthStepButton(
    icon: string,
    label: string,
    step: () => void,
): HTMLButtonElement {
    const BUTTON = document.createElement("button");
    BUTTON.className = "btn btn-icon";
    BUTTON.type = "button";
    BUTTON.setAttribute("aria-label", label);
    BUTTON.title = label;
    const ICON = document.createElement("span");
    ICON.className = `icon ${icon}`;
    ICON.setAttribute("aria-hidden", "true");
    BUTTON.append(ICON);
    BUTTON.onclick = step;
    return BUTTON;
}

/** Turns the page to another month, keeping the focus on the button pressed. */
function stepMonth(
    state: CalendarState,
    actions: MonthActions,
    delta: number,
): void {
    const CALENDAR_STATE = state;
    CALENDAR_STATE.index += delta;
    renderCalendarMonth(CALENDAR_STATE, actions);
    const [PREV, NEXT] = el("calendar").querySelectorAll<HTMLButtonElement>(
        ".calendar-month > button",
    );
    const BUTTONS = [PREV, NEXT];
    if (delta > 0) {
        BUTTONS.reverse();
    }
    BUTTONS.find((button) => button?.disabled === false)?.focus();
}

function monthHeader(
    state: CalendarState,
    actions: MonthActions,
    monthKey: string,
): HTMLElement {
    const HEADER = document.createElement("div");
    HEADER.className = "calendar-month";
    const TITLE = document.createElement("h3");
    TITLE.className = "calendar-month-title";
    TITLE.setAttribute("aria-live", "polite");
    TITLE.textContent = monthLabel(monthKey);
    const PREV = monthStepButton("icon-chevron-left", "Previous month", () => {
        stepMonth(state, actions, -1);
    });
    const NEXT = monthStepButton("icon-chevron-right", "Next month", () => {
        stepMonth(state, actions, 1);
    });
    PREV.disabled = state.index === 0;
    NEXT.disabled = state.index === state.months.length - 1;
    HEADER.append(PREV, TITLE, NEXT);
    return HEADER;
}

function dayButton(
    state: CalendarState,
    actions: MonthActions,
    cell: { date: Date; firstDate: Date; index: number },
): HTMLButtonElement {
    const KEY = dayKey(cell.date);
    const BUTTON = createDayButton({
        date: cell.date,
        firstDate: cell.firstDate,
        keyForDay: KEY,
        marks: actions.dayMarks(KEY),
        rows: mergeDisplayRows(
            state.dates[KEY] ?? [],
            actions.completedBookRowsForDate(KEY),
        ),
        selectedDate: state.selectedDate,
        todayKey: todayDateKey(),
    });
    BUTTON.onclick = () => {
        actions.selectDate(KEY);
    };
    BUTTON.onkeydown = (event) => {
        handleDayKeydown({
            event,
            index: cell.index,
            moveSelectionBy: actions.moveSelectionBy,
            totalCellCount: state.monthCellKeys.length,
        });
    };
    return BUTTON;
}

/** Groups days into the weeks that assistive technology counts as rows. */
function weekRows(days: readonly HTMLElement[]): HTMLElement[] {
    const ROWS: HTMLElement[] = [];
    for (let start = 0; start < days.length; start += CALENDAR_COLUMN_COUNT) {
        const ROW = document.createElement("div");
        ROW.className = "calendar-week";
        ROW.setAttribute("role", "row");
        ROW.append(...days.slice(start, start + CALENDAR_COLUMN_COUNT));
        ROWS.push(ROW);
    }
    return ROWS;
}

function monthGrid(
    state: CalendarState,
    actions: MonthActions,
    monthKey: string,
): HTMLElement {
    const CALENDAR_STATE = state;
    const CELLS = monthCells(monthKey);
    const [YEAR, MONTH] = monthKey.split("-").map(Number);
    const FIRST_DATE = new Date(YEAR ?? 0, (MONTH ?? 1) - 1, 1);
    CALENDAR_STATE.monthCellKeys = CELLS.map((date) => dayKey(date));
    const GRID = document.createElement("div");
    GRID.className = "calendar-grid";
    GRID.setAttribute("role", "grid");
    GRID.setAttribute("aria-label", `Schedule for ${monthLabel(monthKey)}`);
    GRID.append(
        ...weekRows(
            CELLS.map((date, index) =>
                dayButton(state, actions, {
                    date,
                    firstDate: FIRST_DATE,
                    index,
                }),
            ),
        ),
    );
    return GRID;
}

/** Renders the visible month with its navigation and its days. */
export function renderCalendarMonth(
    state: CalendarState,
    actions: MonthActions,
): void {
    const CALENDAR_STATE = state;
    const CALENDAR = el("calendar");
    const MONTH_KEY = state.months[state.index];
    if (!MONTH_KEY) {
        CALENDAR_STATE.monthCellKeys = [];
        CALENDAR.replaceChildren();
        return;
    }
    const WEEKDAYS = document.createElement("div");
    WEEKDAYS.className = "calendar-weekdays";
    WEEKDAYS.append(...createWeekdayHeader());
    CALENDAR.replaceChildren(
        monthHeader(state, actions, MONTH_KEY),
        WEEKDAYS,
        monthGrid(state, actions, MONTH_KEY),
    );
}

/** Builds one day of the month the Schedule's date opens. */
import type {
    CalendarDisplayRow,
    DayButtonArgs,
    DayMarks,
    DayStyleFlags,
    DayStyleFlagsArgs,
} from "../../types/types.ts";
import { WEEKDAY_LABELS } from "./constants.ts";

const DEADLINE_LABEL = "Deadline";
const DONE_LABEL = "Completed";
const EXPECTED_FINISH_LABEL = "Estimated finish";
const FINISHED_LABEL = "Finished";
const FULL_DATE_FORMATTER = new Intl.DateTimeFormat("en-US", {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
});

/** Derives the visual state of a calendar day. */
export function dayStyleFlags(args: DayStyleFlagsArgs): DayStyleFlags {
    return {
        hasFinishRow: args.rows.some((row) => row.finish === true),
        isMuted: args.date.getMonth() !== args.firstDate.getMonth(),
        isPast: args.keyForDay < args.todayKey,
        isSelected: args.selectedDate === args.keyForDay,
        isToday: args.keyForDay === args.todayKey,
    };
}

export function createWeekdayHeader(): HTMLSpanElement[] {
    return WEEKDAY_LABELS.map((label) => {
        const HEAD = document.createElement("span");
        HEAD.className = "calendar-weekday";
        HEAD.textContent = label;
        return HEAD;
    });
}

function applyDayFlagClasses(
    button: HTMLButtonElement,
    flags: DayStyleFlags,
    marks: DayMarks,
): void {
    button.classList.toggle("is-muted", flags.isMuted);
    button.classList.toggle("is-selected", flags.isSelected);
    button.classList.toggle("is-today", flags.isToday);
    button.classList.toggle("is-day-off", marks.isDayOff);
    button.setAttribute("aria-selected", String(flags.isSelected));
    if (flags.isToday) {
        button.setAttribute("aria-current", "date");
    }
}

function hiddenText(text: string, className = ""): HTMLElement {
    const NODE = document.createElement("span");
    NODE.className = `${className} visually-hidden`.trim();
    NODE.textContent = text;
    return NODE;
}

function plannedSessionText(rowCount: number): string {
    if (!rowCount) {
        return "No sessions";
    }
    return `${rowCount} planned`;
}

function mark(className: string, label?: string): HTMLElement {
    const MARK = document.createElement("span");
    MARK.className = className;
    if (label !== undefined) {
        MARK.title = label;
        MARK.append(hiddenText(label));
    }
    return MARK;
}

function sessionMarks(
    rows: CalendarDisplayRow[],
    marks: DayMarks,
): HTMLElement[] {
    if (marks.isDone) {
        return [mark("icon icon-check day-done", DONE_LABEL)];
    }
    if (rows.length > 0) {
        return [mark("day-planned")];
    }
    return [];
}

function finishMarks(flags: DayStyleFlags): HTMLElement[] {
    if (!flags.hasFinishRow) {
        return [];
    }
    if (flags.isPast) {
        return [mark("icon icon-book-check day-finish", FINISHED_LABEL)];
    }
    return [mark("icon icon-book-check day-finish", EXPECTED_FINISH_LABEL)];
}

function deadlineMarks(marks: DayMarks): HTMLElement[] {
    if (!marks.hasDeadline) {
        return [];
    }
    return [mark("icon icon-flag day-deadline", DEADLINE_LABEL)];
}

/** Creates a day button: its numeral over a mark for each thing it holds. */
export function createDayButton(args: DayButtonArgs): HTMLButtonElement {
    const BUTTON = document.createElement("button");
    BUTTON.type = "button";
    BUTTON.className = "day";
    const FLAGS = dayStyleFlags(args);
    applyDayFlagClasses(BUTTON, FLAGS, args.marks);
    BUTTON.dataset.calendarDay = args.keyForDay;
    BUTTON.setAttribute("role", "gridcell");
    const DAY_DATE = document.createElement("span");
    DAY_DATE.className = "day-date";
    DAY_DATE.textContent = String(args.date.getDate());
    DAY_DATE.setAttribute("aria-hidden", "true");
    const MARKS = document.createElement("span");
    MARKS.className = "day-marks";
    MARKS.append(
        ...sessionMarks(args.rows, args.marks),
        ...finishMarks(FLAGS),
        ...deadlineMarks(args.marks),
    );
    BUTTON.append(
        hiddenText(FULL_DATE_FORMATTER.format(args.date)),
        DAY_DATE,
        hiddenText(plannedSessionText(args.rows.length), "day-event-count"),
        MARKS,
    );
    return BUTTON;
}

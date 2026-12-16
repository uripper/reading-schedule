/** Works out what each calendar day shows beyond its planned sessions. */
import type {
    CalendarHandlers,
    CalendarRowWithFinish,
    DayMarks,
} from "../../types/types.ts";
import { sessionKeyFor } from "./utils.ts";

/** Lists the titles due on each day, for books still being read. */
export function deadlineTitlesByDate(
    handlers: Pick<CalendarHandlers, "getBookById" | "listSessionBooks">,
): Map<string, string[]> {
    const TITLES = new Map<string, string[]>();
    for (const { bookId, title } of handlers.listSessionBooks()) {
        const BOOK = handlers.getBookById(bookId);
        if (BOOK?.deadline && BOOK.status !== "read") {
            const DUE = TITLES.get(BOOK.deadline) ?? [];
            TITLES.set(BOOK.deadline, [...DUE, BOOK.title || title]);
        }
    }
    return TITLES;
}

/** Prepares a lookup of the marks for each day, reading the library once. */
export function dayMarksLookup(
    rowsByDate: Record<string, CalendarRowWithFinish[]>,
    handlers: CalendarHandlers,
): (dateKey: string) => DayMarks {
    const DEADLINES = deadlineTitlesByDate(handlers);
    return (dateKey) => {
        const ROWS = rowsByDate[dateKey] ?? [];
        return {
            hasDeadline: DEADLINES.has(dateKey),
            isDayOff: handlers.isDayOff(dateKey),
            isDone:
                ROWS.length > 0 &&
                ROWS.every((row) =>
                    handlers.isSessionCompleted(sessionKeyFor(row)),
                ),
        };
    };
}

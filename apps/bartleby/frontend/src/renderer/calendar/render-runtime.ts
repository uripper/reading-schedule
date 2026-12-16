import type { CalendarRuntimeState } from "../../types/types.ts";
import { enrichRows, groupRowsByDate, monthKeysFromRows } from "./data.ts";
import { buildMonthWindow } from "./month_window.ts";

/**
 * Recomputes derived calendar collections from current raw rows and handlers.
 * @param state - Mutable calendar runtime state.
 * @param isSessionCompleted - Completion checker by session key.
 */
export function refreshDerivedRows(
    state: CalendarRuntimeState,
    isSessionCompleted: (sessionKey: string) => boolean,
): void {
    const CALENDAR_STATE = state;
    const ENRICHED_ROWS = enrichRows(
        CALENDAR_STATE.rawRows,
        CALENDAR_STATE.totalsByBookId,
        isSessionCompleted,
    );
    CALENDAR_STATE.rows = ENRICHED_ROWS;
    CALENDAR_STATE.dates = groupRowsByDate(ENRICHED_ROWS);
    CALENDAR_STATE.months = buildMonthWindow(monthKeysFromRows(ENRICHED_ROWS));
}

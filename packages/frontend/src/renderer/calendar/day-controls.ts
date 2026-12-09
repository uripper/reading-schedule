/** Binds the Schedule heading: the day's date, its neighbors, and today. */
import { el } from "../dom.ts";
import { bindDayPicker } from "./day-picker.ts";
import { todayDateKey } from "./selection.ts";
import { dateHeading, shiftedDayKey } from "./utils.ts";

interface DayControls {
    /** Null when nothing is planned and there is no day to show. */
    readonly dateKey: string | null;
    onPickerOpen(this: void): void;
    selectDate(this: void, dateKey: string): void;
}

/** Shows the day's date and where its buttons lead. */
export function renderDayControls(controls: DayControls): void {
    const { dateKey } = controls;
    const CONTROLS = el("calendarControls");
    CONTROLS.hidden = dateKey === null;
    if (dateKey === null) {
        return;
    }
    el("calendarDayLabel").textContent = dateHeading(dateKey);
    el("calendarDayShortLabel").textContent = dateHeading(dateKey, "short");
    el("calendarPrevDayBtn").onclick = () => {
        controls.selectDate(shiftedDayKey(dateKey, -1));
    };
    el("calendarNextDayBtn").onclick = () => {
        controls.selectDate(shiftedDayKey(dateKey, 1));
    };
    el("calendarTodayBtn").onclick = () => {
        controls.selectDate(todayDateKey());
    };
    bindDayPicker(controls.onPickerOpen);
}

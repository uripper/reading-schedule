/** A day as people say it: Today, Tomorrow, Yesterday, or "Fri, Dec 11". */
import { daysBetween, fromKey } from "@oblomov/domain/dates";
import type { DateKey } from "@oblomov/domain/types";

const NEAR_DAYS: Readonly<Record<number, string>> = {
    [-1]: "Yesterday",
    0: "Today",
    1: "Tomorrow",
};

export function dayLabel(day: DateKey, today: DateKey): string {
    return (
        NEAR_DAYS[daysBetween(today, day)] ??
        fromKey(day).toLocaleDateString(undefined, {
            weekday: "short",
            month: "short",
            day: "numeric",
        })
    );
}

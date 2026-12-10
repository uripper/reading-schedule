import type { Habit, Log } from "./types.ts";

/** A spreadsheet runs a cell starting with one of these as a formula. */
const FORMULA_START = /^[=+\-@\t\r]/u;

/** A CSV cell: formulas are defused with a leading apostrophe, and anything that could split the row is quoted. */
function cell(text: string): string {
    const s = FORMULA_START.test(text) ? `'${text}` : text;
    return /[",\r\n]/u.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/** One row per logged day per habit, oldest first. */
export function toCsv(habits: Habit[], log: Log): string {
    const rows = habits.flatMap((h) =>
        Object.entries(log[h.id] ?? {}).map(([date, e]) =>
            [
                date,
                cell(h.name),
                Math.round(e.value * 100) / 100,
                e.level ?? "",
                e.skipped ? "yes" : "",
            ].join(","),
        ),
    );
    return ["date,habit,value,level,skipped", ...rows.sort()].join("\n");
}

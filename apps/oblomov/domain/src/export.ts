import type { Habit, Log } from "./types.ts";

const cell = (s: string) =>
    /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;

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

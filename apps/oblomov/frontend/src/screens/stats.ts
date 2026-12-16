import { restore } from "@oblomov/domain/app-state";
/** History, rates, and portable data. */
import { fromBackup, toBackup } from "@oblomov/domain/backup";
import { toCsv } from "@oblomov/domain/export";
import {
    completionRate,
    dayHistory,
    type DayStat,
} from "@oblomov/domain/stats";
import { streaks } from "@oblomov/domain/streak";
import type { DateKey } from "@oblomov/domain/types";
import type { Context } from "../context.ts";
import { button, explained, h, heading, hint } from "../dom.ts";
import { dayLabel } from "../ui/day-label.ts";
import { statTile } from "../ui/stat-tile.ts";
import { plural } from "../ui/words.ts";

function download(name: string, type: string, content: string): void {
    const url = URL.createObjectURL(new Blob([content], { type }));
    const link = h("a", { href: url, download: name });
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 0);
}

function restoreInput(ctx: Context): HTMLElement {
    const input = h("input", {
        type: "file",
        accept: ".json,application/json",
        class: "visually-hidden",
    });
    input.addEventListener("change", () => {
        const file = input.files?.[0];
        if (!file) {
            return;
        }
        file.text()
            .then((text) => {
                const backup = fromBackup(text);
                ctx.confirm(
                    "Replace all habits and history with this backup?",
                    () => ctx.store.commit((state) => restore(state, backup)),
                    "Replace",
                );
            })
            .catch(() => ctx.announce("This backup could not be read."));
    });
    return h(
        "div",
        {},
        h("label", { class: "btn restore-button" }, "Restore", input),
        hint(input, "Replaces all habits and history."),
    );
}

/** The chart's numbers in words, since a screen reader reads an image only by its label. */
function chartLabel(history: readonly DayStat[], today: DateKey): string {
    const days = history.map(
        (day) =>
            `${dayLabel(day.date, today)}: ${day.done} done, ${day.scheduled - day.done} missed`,
    );
    return `Habits done and missed over 14 days. ${days.join("; ")}`;
}

export function statsScreen(ctx: Context): HTMLElement {
    const state = ctx.store.current();
    const active = state.habits.filter((h) => !h.archived);
    const rates = active.map((h) =>
        completionRate(h, state.log[h.id] ?? {}, { today: ctx.day }),
    );
    const best = active
        .map((habit) => ({
            name: habit.name,
            ...streaks(habit, state.log[habit.id] ?? {}, ctx.day),
        }))
        .reduce<{ name: string; best: number; unit: "day" | "week" | "month" }>(
            (top, s) => (s.best > top.best ? s : top),
            { name: "", best: 0, unit: "day" },
        );
    const average = rates.length
        ? Math.round((100 * rates.reduce((a, b) => a + b, 0)) / rates.length)
        : 0;
    const section = h("section", { class: "screen" }, heading("Stats"));
    section.append(
        h(
            "div",
            { class: "stat-grid" },
            statTile(
                plural(best.best, best.unit),
                best.name ? `Best streak · ${best.name}` : "Best streak",
            ),
            statTile(`${average}%`, "Done, last 30 days"),
        ),
    );
    const history = dayHistory(active, state.log, { today: ctx.day, days: 14 });
    const chart = h("div", {
        class: "bar-chart",
        role: "img",
        "aria-label": chartLabel(history, ctx.day),
    });
    const scale = Math.max(1, ...history.map((day) => day.scheduled));
    for (const day of history) {
        const bar = h("div", {
            class: "bar-day",
            title: `${day.date}: ${day.done} done, ${day.scheduled - day.done} missed`,
        });
        const stack = h(
            "div",
            { class: "bar-stack" },
            h("span", {
                class: "bar-done",
                style: `height:${(100 * day.done) / scale}%`,
            }),
            h("span", {
                class: "bar-missed",
                style: `height:${(100 * (day.scheduled - day.done)) / scale}%`,
            }),
        );
        bar.append(
            stack,
            h(
                "span",
                { class: "bar-label" },
                String(Number(day.date.slice(-2))),
            ),
        );
        chart.append(bar);
    }
    section.append(
        h("h2", { class: "section-heading" }, "Last 14 days"),
        chart,
        h(
            "p",
            { class: "chart-key" },
            h("span", { class: "key-swatch done", "aria-hidden": "true" }),
            "Done ",
            h("span", { class: "key-swatch missed", "aria-hidden": "true" }),
            "Missed",
        ),
        h("h2", { class: "section-heading" }, "Habits"),
    );
    for (const habit of active) {
        const log = state.log[habit.id] ?? {};
        const streak = streaks(habit, log, ctx.day);
        const rate = Math.round(
            100 * completionRate(habit, log, { today: ctx.day }),
        );
        section.append(
            button(
                `${habit.name} · Streak: ${plural(streak.current, streak.unit)} · ${rate}% done`,
                () => ctx.go(`/habit/${habit.id}`),
                "btn list-row",
            ),
        );
    }
    const archived = state.habits.filter((h) => h.archived);
    if (archived.length) {
        section.append(
            h("h2", { class: "section-heading" }, "Archived"),
            ...archived.map((habit) =>
                button(
                    habit.name,
                    () => ctx.go(`/habit/${habit.id}`),
                    "btn list-row",
                ),
            ),
        );
    }
    section.append(
        h("h2", { class: "section-heading" }, "Your data"),
        h(
            "div",
            { class: "action-row" },
            explained(
                button("Back up", () =>
                    download(
                        "oblomov-backup.json",
                        "application/json",
                        toBackup(state),
                    ),
                ),
                "Save a file to restore later.",
            ),
            button("Export CSV", () =>
                download(
                    "oblomov.csv",
                    "text/csv",
                    toCsv(state.habits, state.log),
                ),
            ),
            restoreInput(ctx),
        ),
    );
    return section;
}

/** Seeds for the persona tests: habits of each kind, running timers, and readers for what was saved. */
import type { Backup } from "@oblomov/domain/backup";
import type { Habit, HabitLog } from "@oblomov/domain/types";
import { mountApp } from "../../src/app.ts";
import { day, empty, habit } from "./app.ts";

export const MS_PER_MINUTE = 60_000;

export const countHabit: Habit = {
    ...habit,
    kind: "count",
    unit: "push-ups",
    levels: [{ label: "One push-up", target: 1 }],
};
export const limitHabit: Habit = {
    ...habit,
    kind: "limit",
    unit: "coffees",
    levels: [{ label: "At most 2", target: 2 }],
};
export const timerHabit = (id: string, name: string): Habit => ({
    ...habit,
    id,
    name,
    kind: "timer",
    unit: "min",
    levels: [{ label: "Sit for a minute", target: 1 }],
});

/** Mounts the app on `route` with saved data that may include running timers. */
export function mountWith(
    route: string,
    data: Partial<Backup> & { timers?: Record<string, number> },
    today: () => string = () => day,
): void {
    localStorage.clear();
    localStorage.setItem(
        "oblomov",
        JSON.stringify({ app: "habit-track", version: 1, ...empty, ...data }),
    );
    document.body.innerHTML =
        '<header id="appHeader"></header><main id="mainContent"></main><nav id="mobileNav"></nav><p id="status"></p>';
    location.hash = route;
    let id = 0;
    mountApp({
        root: document,
        storage: localStorage,
        today,
        newId: () => `new${++id}`,
    });
}

export function savedLog(habitId: string): HabitLog {
    const saved: unknown = JSON.parse(localStorage.getItem("oblomov") ?? "{}");
    if (!saved || typeof saved !== "object" || !("log" in saved)) {
        return {};
    }
    const log = saved.log as Record<string, HabitLog>;
    return log[habitId] ?? {};
}

/** The name a screen reader reads for an element. */
export const accessibleName = (element: Element): string =>
    element.getAttribute("aria-label") ?? element.textContent;

export function buttonIn(root: ParentNode, text: string): HTMLButtonElement {
    const found = [...root.querySelectorAll("button")].find((b) =>
        b.textContent.includes(text),
    );
    if (!found) {
        throw new Error(`No ${text} button`);
    }
    return found;
}

export const ISO_DAY = /\d{4}-\d{2}-\d{2}/u;

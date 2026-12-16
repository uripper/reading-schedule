import { toBackup } from "@oblomov/domain/backup";
import type { Backup } from "@oblomov/domain/backup";
import { mountApp } from "../../src/app.ts";

export const day = "2026-12-10";
export const habit = {
    id: "h1",
    name: "Floss",
    kind: "check" as const,
    unit: "",
    levels: [{ label: "One tooth", target: 1 }],
    schedule: { type: "daily" as const },
    anchor: "brush my teeth",
    pearl: false,
    celebration: "",
    reminder: null,
    color: "",
    startDate: day,
    archived: false,
    rehearsals: 0,
};
export const empty: Backup = {
    habits: [],
    log: {},
    chains: [],
    aspirations: [],
    doneSteps: {},
};
export function mount(route: string, backup: Backup = empty): void {
    localStorage.clear();
    localStorage.setItem("oblomov", toBackup(backup));
    document.body.innerHTML =
        '<header id="appHeader"></header><main id="mainContent"></main><nav id="mobileNav"></nav><p id="status"></p>';
    location.hash = route;
    let id = 0;
    mountApp({
        root: document,
        storage: localStorage,
        today: () => day,
        newId: () => `new${++id}`,
    });
}
export const click = (text: string): void => {
    const control = [
        ...document.querySelectorAll<HTMLButtonElement>("main button"),
    ].find((button) => button.textContent.includes(text));
    if (!control) {
        throw new Error(`No ${text} button`);
    }
    control.click();
};
export function must<T extends Element>(selector: string): T {
    const element = document.querySelector<T>(selector);
    if (!element) {
        throw new Error(`Missing ${selector}`);
    }
    return element;
}

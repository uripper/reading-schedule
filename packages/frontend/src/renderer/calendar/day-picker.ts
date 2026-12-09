/** Opens the month under the Schedule's date, and closes it again. */
import { el } from "../dom.ts";
import { syncFloatingMenu } from "../floating_menu.ts";

const SELECTED_DAY = ".day.is-selected";
let outsideListeners: AbortController | null = null;

function isOpen(): boolean {
    return outsideListeners !== null;
}

function holds(target: EventTarget | null): boolean {
    return (
        target instanceof Node &&
        (el("calendar").contains(target) ||
            el("calendarDayBtn").contains(target))
    );
}

function closeOnEscape(event: KeyboardEvent): void {
    if (event.key === "Escape") {
        closeDayPicker();
        el("calendarDayBtn").focus();
    }
}

function closeOnBlur(event: FocusEvent): void {
    if (event.relatedTarget !== null && !holds(event.relatedTarget)) {
        closeDayPicker();
    }
}

function closeOnOutsidePress(event: Event): void {
    if (!holds(event.target)) {
        closeDayPicker();
    }
}

function openDayPicker(): void {
    const PANEL = el("calendar");
    const BUTTON = el("calendarDayBtn");
    outsideListeners = new AbortController();
    const { signal } = outsideListeners;
    document.addEventListener("pointerdown", closeOnOutsidePress, { signal });
    document.addEventListener("keydown", closeOnEscape, { signal });
    for (const NODE of [PANEL, BUTTON]) {
        NODE.addEventListener("focusout", closeOnBlur, { signal });
    }
    BUTTON.setAttribute("aria-expanded", "true");
    syncFloatingMenu(PANEL, BUTTON, true);
    PANEL.querySelector<HTMLElement>(SELECTED_DAY)?.focus({
        preventScroll: true,
    });
}

export function closeDayPicker(): void {
    outsideListeners?.abort();
    outsideListeners = null;
    const BUTTON = el("calendarDayBtn");
    BUTTON.setAttribute("aria-expanded", "false");
    syncFloatingMenu(el("calendar"), BUTTON, false);
}

/** Picks a day: the month closes and the date takes the focus back. */
export function closeAfterPick(): void {
    if (isOpen()) {
        closeDayPicker();
        el("calendarDayBtn").focus();
    }
}

export function bindDayPicker(onOpen: () => void): void {
    el("calendarDayBtn").onclick = () => {
        if (isOpen()) {
            closeDayPicker();
            return;
        }
        onOpen();
        openDayPicker();
    };
}

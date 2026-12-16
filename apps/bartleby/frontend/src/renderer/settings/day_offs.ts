import { el } from "../dom.ts";
import { dayOffDatesFromInput } from "./day-off-dates.ts";

const MONTH_AND_YEAR = new Intl.DateTimeFormat(undefined, {
    month: "long",
    year: "numeric",
});
const WEEKDAY = new Intl.DateTimeFormat(undefined, { weekday: "short" });
const FULL_DATE = new Intl.DateTimeFormat(undefined, { dateStyle: "long" });

function dispatchDayOffChange(target: HTMLElement): void {
    target.dispatchEvent(new Event("change", { bubbles: true }));
}

function dateOf(day: string): Date {
    return new Date(`${day}T00:00`);
}

function removeIcon(): HTMLElement {
    const ICON = document.createElement("span");
    ICON.className = "icon icon-x";
    ICON.setAttribute("aria-hidden", "true");
    return ICON;
}

function dayChip(day: string, remove: () => void): HTMLButtonElement {
    const BUTTON = document.createElement("button");
    const NAME = document.createElement("span");
    BUTTON.className = "chip";
    BUTTON.type = "button";
    BUTTON.dataset.day = day;
    NAME.textContent = `${WEEKDAY.format(dateOf(day))} ${dateOf(day).getDate()}`;
    BUTTON.setAttribute(
        "aria-label",
        `Remove ${NAME.textContent}, ${FULL_DATE.format(dateOf(day))}`,
    );
    BUTTON.append(NAME, removeIcon());
    BUTTON.addEventListener("click", remove);
    return BUTTON;
}

function monthRow(month: string, chips: readonly HTMLElement[]): HTMLElement {
    const ROW = document.createElement("div");
    const LABEL = document.createElement("span");
    const LIST = document.createElement("div");
    ROW.className = "item settings-month";
    LABEL.className = "settings-name";
    LABEL.textContent = month;
    LIST.className = "chip-list";
    LIST.append(...chips);
    ROW.append(LABEL, LIST);
    return ROW;
}

/**
 * Renders a row of removable dates for each month with days off.
 * @param dayOffs - Current day-off date keys.
 * @param setDayOffs - State setter for day-off updates.
 */
export function renderDayOffs(
    dayOffs: string[],
    setDayOffs: (nextDayOffs: string[]) => void,
): void {
    const LIST = el("dayOffList");
    const MONTHS = new Map<string, HTMLElement[]>();
    for (const DAY of dayOffs) {
        const MONTH = MONTH_AND_YEAR.format(dateOf(DAY));
        const CHIP = dayChip(DAY, () => {
            setDayOffs(dayOffs.filter((value) => value !== DAY));
            dispatchDayOffChange(LIST);
        });
        MONTHS.set(MONTH, [...(MONTHS.get(MONTH) ?? []), CHIP]);
    }
    LIST.replaceChildren(
        ...Array.from(MONTHS, ([month, chips]) => monthRow(month, chips)),
    );
}

function sortedUniqueDayOffs(dayOffs: string[]): string[] {
    const UNIQUE_DAY_OFFS = Array.from(new Set(dayOffs));
    UNIQUE_DAY_OFFS.sort((left, right) => left.localeCompare(right));
    return UNIQUE_DAY_OFFS;
}

/**
 * Binds the "add day off" button to append unique sorted date chips.
 * @param getDayOffs - Getter for current day-off values.
 * @param setDayOffs - State setter for day-off updates.
 */
export function bindDayOffAddButton(
    getDayOffs: () => string[],
    setDayOffs: (nextDayOffs: string[]) => void,
): void {
    el<HTMLButtonElement>("addDayOffBtn").onclick = () => {
        const DAY_OFF_INPUT = el<HTMLInputElement>("dayOffPicker");
        const SELECTED_DAYS = dayOffDatesFromInput(DAY_OFF_INPUT.value);
        const EXISTING = getDayOffs();
        if (SELECTED_DAYS.length === 0) {
            return;
        }
        setDayOffs(sortedUniqueDayOffs([...EXISTING, ...SELECTED_DAYS]));
        DAY_OFF_INPUT.value = "";
        dispatchDayOffChange(DAY_OFF_INPUT);
    };
}

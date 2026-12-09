/**
 * Renders and resets the active Today carousel control panel.
 */
import { el } from "../../dom.ts";
import {
    afterSessionSummary,
    projectedPercent,
} from "./today-after-session.ts";
import { logSessionButtonText } from "./today_carousel_actions.ts";
import type { TodayCarouselActiveItem } from "./today_carousel_model.ts";
import { formatPagesTotalText } from "./today_carousel_progress.ts";

const EMPTY_CLASS = "is-empty";

/**
 * Updates the primary Today action button text and completion styling.
 * @param completed - Whether the active session is complete.
 */
export function setLogButtonState(completed: boolean): void {
    const BUTTON = el<HTMLButtonElement>("todayLogSessionBtn");
    const PANEL = el<HTMLElement>("todayFocusPanel");
    BUTTON.textContent = logSessionButtonText(completed);
    BUTTON.setAttribute("aria-pressed", String(completed));
    BUTTON.classList.toggle("is-complete", completed);
    PANEL.classList.toggle("is-complete", completed);
}

/**
 * Toggles progress-field editability for the active Today session.
 * @param completed - Whether the active session is complete.
 */
export function setProgressInputsDisabled(completed: boolean): void {
    const DISABLED = completed;
    el<HTMLInputElement>("todayPagesInput").disabled = DISABLED;
    el<HTMLInputElement>("todayPercentInput").disabled = DISABLED;
}

/**
 * Enables or disables the planned minutes and the log/remove buttons together.
 * @param disabled - Whether the controls should be disabled.
 */
export function setActionButtonsDisabled(disabled: boolean): void {
    el<HTMLButtonElement>("todayLogSessionBtn").disabled = disabled;
    el<HTMLInputElement>("todayMinutesInput").disabled = disabled;
    el<HTMLButtonElement>("todayRemoveSessionBtn").disabled = disabled;
}

/**
 * Clears stale event handlers when the Today carousel has no active row.
 */
export function clearNoDataHandlers(): void {
    el<HTMLButtonElement>("todayLogSessionBtn").onclick = null;
    el<HTMLButtonElement>("todayRemoveSessionBtn").onclick = null;
    el<HTMLInputElement>("todayMinutesInput").oninput = null;
    el<HTMLInputElement>("todayMinutesInput").onkeydown = null;
    el<HTMLInputElement>("todayMinutesInput").onblur = null;
    el<HTMLInputElement>("todayPagesInput").oninput = null;
    el<HTMLInputElement>("todayPercentInput").oninput = null;
    el<HTMLInputElement>("todayPercentInput").onblur = null;
}

/** Shows the book's name and where the session is expected to end. */
export function renderActivePanel(active: TodayCarouselActiveItem): void {
    const AFTER = afterSessionSummary(active);
    el("todayFocusPanel").classList.remove(EMPTY_CLASS);
    setText("todayBookTitle", active.book.title);
    setText("todayBookAuthor", active.book.author);
    setText("todayAfterSessionValue", AFTER.value);
    setText("todayAfterSessionGain", AFTER.gain);
    setText(
        "todayProgressPagesTotalText",
        formatPagesTotalText(active.pagesTotal),
    );
    setText("todayRulerTotalText", rulerTotalText(active.pagesTotal));
    renderProjectedMark(projectedPercent(active));
}

/** Leaves only a message in the panel when no session is selected. */
export function renderEmptyPanel(title: string): void {
    el("todayFocusPanel").classList.add(EMPTY_CLASS);
    setText("todayBookTitle", title);
    setText("todayBookAuthor", "");
    setText("todayAfterSessionValue", "");
    setText("todayAfterSessionGain", "");
    setText("todayProgressPagesTotalText", "");
    setText("todayRulerTotalText", "");
    renderProjectedMark(null);
}

function rulerTotalText(pagesTotal: number | null): string {
    if (pagesTotal === null) {
        return "";
    }
    return `${formatPagesTotalText(pagesTotal)} pages`;
}

function setText(id: string, text: string): void {
    el(id).textContent = text;
}

/** Moves the dashed line on the ruler to the page the session should reach. */
function renderProjectedMark(percent: number | null): void {
    const MARK = el("todayRulerMark");
    MARK.hidden = percent === null;
    MARK.style.setProperty("--ruler-projected", String(percent ?? 0));
}

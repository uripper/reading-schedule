/**
 * Binds Today progress inputs to row-local draft and visual state.
 */
import { el } from "../../dom.ts";
import { afterSessionSummary } from "./today-after-session.ts";
import { finalizedPercentDraftText } from "./today-progress-percent.ts";
import type { TodayCarouselActiveItem } from "./today_carousel_model.ts";
import type { TodayProgressDraft } from "./today_carousel_progress.ts";
import {
    boundedTodayProgressDraft,
    buildTodayProgressInputViewModel,
} from "./today_carousel_progress.ts";
import type { ProgressUnit } from "./today_carousel_state.ts";
import {
    chooseProgressUnit,
    chosenProgressUnit,
    progressDraft,
    setProgressDraft,
} from "./today_carousel_state.ts";

const EMPTY_TEXT = "";
const RULER_ID = "todayProgressIndicator";

/** Returns the row-local draft for the active session. */
function currentDraft(
    active: TodayCarouselActiveItem,
): TodayProgressDraft | null {
    return progressDraft(active.row.rowKey);
}

/** Reads the progress pair currently displayed in the DOM. */
function liveDraft(): TodayProgressDraft {
    return {
        pagesText: el<HTMLInputElement>("todayPagesInput").value,
        percentText: el<HTMLInputElement>("todayPercentInput").value,
    };
}

function rulerCaption(percentText: string): string {
    if (percentText === EMPTY_TEXT) {
        return EMPTY_TEXT;
    }
    return `${percentText}% reached`;
}

/** Fills and captions the ruler, following edits as they are typed. */
function renderRuler(percentText: string): void {
    el("todayRulerPercentText").textContent = rulerCaption(percentText);
    const RULER = document.getElementById(RULER_ID);
    if (RULER !== null) {
        (RULER as HTMLProgressElement).value =
            Number.parseFloat(percentText) || 0;
    }
}

/** Shows the percentage in its field and on the ruler. */
function renderPercent(valueText: string, hintText: string): void {
    const PERCENT_INPUT = el<HTMLInputElement>("todayPercentInput");
    PERCENT_INPUT.value = valueText;
    PERCENT_INPUT.placeholder = hintText;
    renderRuler(valueText || hintText);
}

/**
 * Update the Today carousel's progress input fields (pages and percent) from the provided active item.
 * @example
 * applyProgressInputViewModel(activeItem)
 * undefined
 * @param active - The active carousel item containing pagesRead, progressPercent, pagesTotal and draft state used to build the view model.
 * @returns No return value; updates DOM input elements directly.
 **/
function applyProgressInputViewModel(active: TodayCarouselActiveItem): void {
    const VIEW_MODEL = buildTodayProgressInputViewModel({
        currentPagesRead: active.pagesRead,
        currentPercent: active.progressPercent,
        draft: currentDraft(active),
        pagesTotal: active.pagesTotal,
    });
    const PAGES_INPUT = el<HTMLInputElement>("todayPagesInput");
    PAGES_INPUT.value = VIEW_MODEL.pagesText;
    PAGES_INPUT.placeholder = VIEW_MODEL.pagesPlaceholder;
    renderPercent(VIEW_MODEL.percentText, VIEW_MODEL.percentPlaceholder);
    if (VIEW_MODEL.pagesMax === EMPTY_TEXT) {
        PAGES_INPUT.removeAttribute("max");
        return;
    }
    PAGES_INPUT.max = VIEW_MODEL.pagesMax;
}

/** Bounds, stores, and redisplays the active row's live progress draft. */
function syncProgressDraft(active: TodayCarouselActiveItem): void {
    const DRAFT = boundedTodayProgressDraft({
        draft: liveDraft(),
        pagesTotal: active.pagesTotal,
    });
    setProgressDraft({
        ...DRAFT,
        rowKey: active.row.rowKey,
    });
    applyProgressInputViewModel(active);
}

/** Rounds the percentage draft when editing ends. */
function finalizePercentDraft(active: TodayCarouselActiveItem): void {
    const PERCENT_INPUT = el<HTMLInputElement>("todayPercentInput");
    PERCENT_INPUT.value = finalizedPercentDraftText(PERCENT_INPUT.value);
    syncProgressDraft(active);
}

/** Empties the other field, so the unit typed last is the one saved. */
function replaceOtherDraft(
    otherInputId: string,
    active: TodayCarouselActiveItem,
): void {
    el<HTMLInputElement>(otherInputId).value = EMPTY_TEXT;
    syncProgressDraft(active);
}

/** Starts in percent only for a book whose page count is unknown. */
function progressUnitFor(active: TodayCarouselActiveItem): ProgressUnit {
    const CHOSEN = chosenProgressUnit();
    if (CHOSEN !== null) {
        return CHOSEN;
    }
    if (active.pagesTotal === null) {
        return "percent";
    }
    return "pages";
}

/** Shows the field and the session estimate in one unit. */
function showProgressUnit(
    active: TodayCarouselActiveItem,
    unit: ProgressUnit,
): void {
    const AFTER = afterSessionSummary(active, unit);
    el("todayAfterSessionValue").textContent = AFTER.value;
    el("todayAfterSessionGain").textContent = AFTER.gain;
    el<HTMLSelectElement>("todayProgressUnit").value = unit;
    el("todayPagesField").hidden = unit !== "pages";
    el("todayPercentField").hidden = unit !== "percent";
}

/** Shows the field for the unit the reader picked. */
function changeProgressUnit(active: TodayCarouselActiveItem): void {
    if (el<HTMLSelectElement>("todayProgressUnit").value === "percent") {
        chooseProgressUnit("percent");
        showProgressUnit(active, "percent");
        return;
    }
    chooseProgressUnit("pages");
    showProgressUnit(active, "pages");
}

/** Binds page and percentage editing for the active Today session. */
export function bindTodayProgressInputs(active: TodayCarouselActiveItem): void {
    const PAGES_INPUT = el<HTMLInputElement>("todayPagesInput");
    const PERCENT_INPUT = el<HTMLInputElement>("todayPercentInput");
    applyProgressInputViewModel(active);
    showProgressUnit(active, progressUnitFor(active));
    el<HTMLSelectElement>("todayProgressUnit").onchange = () => {
        changeProgressUnit(active);
    };
    PAGES_INPUT.oninput = () => {
        replaceOtherDraft("todayPercentInput", active);
    };
    PERCENT_INPUT.oninput = () => {
        replaceOtherDraft("todayPagesInput", active);
    };
    PERCENT_INPUT.onblur = () => {
        finalizePercentDraft(active);
    };
}

/** Clears progress values, hints, bounds, and entered-value styling. */
export function resetTodayProgressInputs(): void {
    const PAGES_INPUT = el<HTMLInputElement>("todayPagesInput");
    PAGES_INPUT.value = EMPTY_TEXT;
    PAGES_INPUT.placeholder = EMPTY_TEXT;
    PAGES_INPUT.removeAttribute("max");
    renderPercent(EMPTY_TEXT, EMPTY_TEXT);
}

/**
 * Binds Today progress inputs to row-local draft and visual state.
 */
import { el } from "../../dom.ts";
import { finalizedPercentDraftText } from "./today-progress-percent.ts";
import type { TodayCarouselActiveItem } from "./today_carousel_model.ts";
import type { TodayProgressDraft } from "./today_carousel_progress.ts";
import {
    boundedTodayProgressDraft,
    buildTodayProgressInputViewModel,
} from "./today_carousel_progress.ts";
import { progressDraft, setProgressDraft } from "./today_carousel_state.ts";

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

/** Fills the ruler to the percentage on screen, following edits as they are typed. */
function renderRuler(percentText: string): void {
    const RULER = document.getElementById(RULER_ID);
    if (RULER !== null) {
        (RULER as HTMLProgressElement).value =
            Number.parseFloat(percentText) || 0;
    }
}

/** Sizes the inline percentage field to the digits it shows. */
function renderPercent(valueText: string, hintText: string): void {
    const PERCENT_INPUT = el<HTMLInputElement>("todayPercentInput");
    PERCENT_INPUT.value = valueText;
    PERCENT_INPUT.placeholder = hintText;
    PERCENT_INPUT.size = Math.max(1, (valueText || hintText).length);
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

/** Binds page and percentage editing for the active Today session. */
export function bindTodayProgressInputs(active: TodayCarouselActiveItem): void {
    const PAGES_INPUT = el<HTMLInputElement>("todayPagesInput");
    const PERCENT_INPUT = el<HTMLInputElement>("todayPercentInput");
    applyProgressInputViewModel(active);
    PAGES_INPUT.oninput = () => {
        syncProgressDraft(active);
    };
    PERCENT_INPUT.oninput = () => {
        syncProgressDraft(active);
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

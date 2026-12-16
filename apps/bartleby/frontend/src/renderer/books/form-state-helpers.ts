import type { BookFormRefs, BookStatus } from "@reading-schedule/contracts";
import { setDateInputValue, syncDateInputDisabled } from "../date_control.ts";
import { WORDS_PER_PAGE } from "./constants.ts";
import { reserveImageShape } from "./cover-shapes.ts";
import { isLocalAssetSource, resolveCoverSource } from "./cover-source.ts";
import { pagesFromPercent, percentMatchingPages } from "./progress-rounding.ts";
import { SHELF_SELECT_CREATE_NEW } from "./shelf.ts";
import {
    BOOK_STATUS_DROPPED,
    BOOK_STATUS_IN_PROGRESS,
    BOOK_STATUS_READ,
    BOOK_STATUS_TO_READ,
} from "./status_catalog.ts";
import { clamp, toOptionalInt } from "./utils.ts";
import { parseWordCount } from "./word_count.ts";

export const DEFAULT_PROGRESS = "0";
export const DEFAULT_PRIORITY = "3";
export const DEFAULT_DIFFICULTY = "3";
export const DEFAULT_MIN_BLOCKS = "1";
export const DEFAULT_STATUS = BOOK_STATUS_TO_READ;

const PROGRESS_MAX = 100;

/**
 * Updates the book cover preview image and empty-state class.
 * @param refs - Form DOM references for the book dialog.
 * @param src - URL/path to show in the preview.
 */
export function setCoverPreview(refs: BookFormRefs, src: string): void {
    const PREVIEW = refs.coverPreview;
    const RESOLVED_SRC = resolveCoverSource(src);
    PREVIEW.crossOrigin = isLocalAssetSource(RESOLVED_SRC) ? "anonymous" : null;
    PREVIEW.src = RESOLVED_SRC;
    const PANEL = PREVIEW.parentElement;
    if (RESOLVED_SRC !== "" && PANEL) {
        reserveImageShape(PANEL, PREVIEW);
    }
    PREVIEW.classList.toggle("is-empty", RESOLVED_SRC === "");
}

/**
 * Writes optional integer values into text inputs without `"null"` artifacts.
 * @param inputNode - Input node to update.
 * @param value - Number to render, or empty when missing.
 */
export function setOptionalIntegerInputValue(
    inputNode: HTMLInputElement,
    value: number | null | undefined,
): void {
    const TARGET_INPUT = inputNode;
    TARGET_INPUT.value = "";
    if (value === null || value === undefined) {
        return;
    }
    TARGET_INPUT.value = String(value);
}

/**
 * Clears optional date inputs using both string and date-value channels.
 * @param inputNode - Date input node to clear.
 */
export function clearOptionalDateInputValue(inputNode: HTMLInputElement): void {
    setDateInputValue(inputNode, "");
}

/**
 * Writes optional date text into a date input without stale browser state.
 * @param inputNode - Date input node to update.
 * @param value - ISO date string when present.
 */
export function setOptionalDateInputValue(
    inputNode: HTMLInputElement,
    value: string | null | undefined,
): void {
    const NORMALIZED_VALUE = fallbackText(value).trim();
    setDateInputValue(inputNode, NORMALIZED_VALUE);
}

/**
 * Returns fallback text when a value is empty, null, or undefined.
 * @param value - Candidate text value.
 * @param fallback - Value used when `value` is missing.
 * @returns `value` when present; otherwise `fallback`.
 */
export function fallbackText(
    value: string | null | undefined,
    fallback = "",
): string {
    if (value === null || value === undefined || value === "") {
        return fallback;
    }
    return value;
}

/**
 * Returns number text or fallback when numeric value is absent/zero.
 * @param value - Candidate numeric value.
 * @param fallback - Value used when `value` is missing.
 * @returns String form of `value` or the provided fallback.
 */
export function fallbackNumberText(
    value: number | null | undefined,
    fallback: string,
): string {
    if (value === null || value === undefined || value === 0) {
        return fallback;
    }
    return String(value);
}

/**
 * Reads and validates required title input.
 * @param refs - Form DOM references for the book dialog.
 * @returns Trimmed title text.
 * @throws {Error} Thrown when the title is blank.
 */
export function requiredTitle(refs: BookFormRefs): string {
    const TITLE = refs.titleInput.value.trim();
    if (!TITLE) {
        throw new Error("Title is required.");
    }
    return TITLE;
}

/**
 * Reads and normalizes selected status into a supported book status.
 * @param refs - Form DOM references for the book dialog.
 * @returns Supported book status value.
 */
export function validatedStatusSelection(refs: BookFormRefs): BookStatus {
    const RAW = String(refs.statusSelectInput.value).trim();
    if (RAW === BOOK_STATUS_READ) {
        return BOOK_STATUS_READ;
    }
    if (RAW === BOOK_STATUS_IN_PROGRESS) {
        return BOOK_STATUS_IN_PROGRESS;
    }
    if (RAW === BOOK_STATUS_DROPPED) {
        return BOOK_STATUS_DROPPED;
    }
    return BOOK_STATUS_TO_READ;
}

/**
 * Shows or hides the finish date and Read Again based on selected status.
 * @param refs - Form DOM references for the book dialog.
 * @param status - Current normalized status value.
 */
function toggleReadControls(refs: BookFormRefs, status: BookStatus): void {
    const { finishedAtField, finishedAtInput, readAgainBtn } = refs;
    const IS_READ = status === BOOK_STATUS_READ;
    finishedAtField.hidden = !IS_READ;
    readAgainBtn.hidden = !IS_READ;
    syncDateInputDisabled(finishedAtInput, !IS_READ);
}

/**
 * Synchronizes finish date and Read Again controls with current status selection.
 * @param refs - Form DOM references for the book dialog.
 */
export function syncFinishedAtFieldState(refs: BookFormRefs): void {
    const STATUS = validatedStatusSelection(refs);
    toggleReadControls(refs, STATUS);
}

function lengthInputs(refs: BookFormRefs): {
    pagesRead: number | null;
    pagesTotal: number | null;
    progress: number;
    wordsTotal: number | null;
} {
    return {
        pagesRead: toOptionalInt(refs.pagesReadInput.value),
        pagesTotal: toOptionalInt(refs.pagesTotalInput.value),
        progress: clamp(Number(refs.progressInput.value), 0, PROGRESS_MAX),
        wordsTotal: parseWordCount(refs.wordsInput.value),
    };
}

function hasPositiveLength(value: number | null): boolean {
    return value !== null && value > 0;
}

function assertHasLengthInput(
    wordsTotal: number | null,
    pagesTotal: number | null,
): void {
    if (hasPositiveLength(wordsTotal) || hasPositiveLength(pagesTotal)) {
        return;
    }
    throw new Error("Enter estimated words or total pages.");
}

function normalizedPageProgress(
    pagesTotal: number,
    pagesRead: number | null,
    progress: number,
): { pagesRead: number; progress: number } {
    const CLAMPED_PAGES_READ = clamp(
        pagesRead ?? pagesFromPercent(progress, pagesTotal),
        0,
        pagesTotal,
    );
    return {
        pagesRead: CLAMPED_PAGES_READ,
        progress: percentMatchingPages(
            CLAMPED_PAGES_READ,
            pagesTotal,
            progress,
        ),
    };
}

function estimatedWordsTotal(
    wordsTotal: number | null,
    pagesTotal: number,
): number {
    if (wordsTotal !== null && wordsTotal > 0) {
        return wordsTotal;
    }
    return pagesTotal * WORDS_PER_PAGE;
}

/**
 * Parses and validates length/progress inputs into normalized numeric values.
 * @param refs - Form DOM references for the book dialog.
 * @returns Parsed length and progress values for normalization.
 * @throws {Error} Thrown when neither words nor page total is provided.
 */
export function deriveLengthAndProgress(refs: BookFormRefs): {
    wordsTotal: number | null;
    pagesTotal: number | null;
    pagesRead: number | null;
    progress: number;
} {
    const INPUTS = lengthInputs(refs);
    assertHasLengthInput(INPUTS.wordsTotal, INPUTS.pagesTotal);

    const PAGES_TOTAL = INPUTS.pagesTotal;
    if (PAGES_TOTAL !== null && hasPositiveLength(PAGES_TOTAL)) {
        const NORMALIZED = normalizedPageProgress(
            PAGES_TOTAL,
            INPUTS.pagesRead,
            INPUTS.progress,
        );
        return {
            pagesRead: NORMALIZED.pagesRead,
            pagesTotal: PAGES_TOTAL,
            progress: NORMALIZED.progress,
            wordsTotal: estimatedWordsTotal(INPUTS.wordsTotal, PAGES_TOTAL),
        };
    }

    return {
        pagesRead: null,
        pagesTotal: PAGES_TOTAL,
        progress: INPUTS.progress,
        wordsTotal: INPUTS.wordsTotal,
    };
}

/**
 * Reads shelf selection and rejects the placeholder create-new option.
 * @param refs - Form DOM references for the book dialog.
 * @returns Selected shelf id.
 * @throws {Error} Thrown when no valid shelf is selected.
 */
export function validatedShelfSelection(refs: BookFormRefs): string {
    const SHELF = refs.shelfSelectInput.value;
    if (SHELF === SHELF_SELECT_CREATE_NEW) {
        throw new Error(
            "Choose a shelf from the Shelf list, or finish naming the new shelf.",
        );
    }
    return SHELF;
}

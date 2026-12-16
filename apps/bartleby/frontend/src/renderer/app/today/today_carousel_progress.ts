/**
 * Builds and validates the paired page and percentage progress drafts.
 */
import {
    pagesFromPercent,
    percentFromPages,
    roundedProgressPercent,
} from "../../books/progress-rounding.ts";
import { boundedPercentDraftText } from "./today-progress-percent.ts";

const EMPTY_TEXT = "";
const MIN_PROGRESS = 0;
const UNKNOWN_PAGES_TOTAL = "--";
const EMPTY_PROGRESS_DRAFT: TodayProgressDraft = {
    pagesText: EMPTY_TEXT,
    percentText: EMPTY_TEXT,
};

export interface TodayProgressDraft {
    pagesText: string;
    percentText: string;
}

interface TodayProgressInputViewModel {
    pagesMax: string;
    pagesPlaceholder: string;
    pagesText: string;
    percentPlaceholder: string;
    percentText: string;
}

type NormalizedPagesValueOptions = {
    currentPagesRead: number | null;
    pagesText: string;
    pagesTotal: number | null;
};

function isBlankText(value: string): boolean {
    return value.trim() === EMPTY_TEXT;
}

function parseOptionalNumber(valueRaw: string): number | null {
    const VALUE_TEXT = valueRaw.trim();
    if (VALUE_TEXT === EMPTY_TEXT) {
        return null;
    }
    const PARSED = Number(VALUE_TEXT);
    if (!Number.isFinite(PARSED)) {
        return null;
    }
    return PARSED;
}

function roundedPages(value: number): number {
    return Math.round(value);
}

function formattedPagesValue(pagesRead: number | null): string {
    if (pagesRead === null) {
        return EMPTY_TEXT;
    }
    return String(roundedPages(pagesRead));
}

function formattedPercentValue(percent: number): string {
    return String(roundedProgressPercent(percent));
}

/**
 * Trim input text and return a bounded numeric string if the trimmed value is a parsable number, enforcing a minimum and an optional maximum.
 * @example
 * boundedText(" 5 ", 10)
 * "5"
 * @param {{string}} {{valueRaw}} - Raw text input which may contain whitespace or a numeric value.
 * @param {{number|null}} {{maximum}} - Optional upper bound; if null no upper bound is applied.
 * @returns {{string}} Return the trimmed original text, the clamped numeric value as a string, or the empty text.
 **/
function boundedText(valueRaw: string, maximum: number | null): string {
    const VALUE_TEXT = valueRaw.trim();
    if (VALUE_TEXT === EMPTY_TEXT) {
        return EMPTY_TEXT;
    }
    const PARSED = parseOptionalNumber(VALUE_TEXT);
    if (PARSED === null) {
        return VALUE_TEXT;
    }
    if (PARSED < MIN_PROGRESS) {
        return String(MIN_PROGRESS);
    }
    return boundedMaximumText(PARSED, VALUE_TEXT, maximum);
}

function boundedMaximumText(
    parsed: number,
    valueText: string,
    maximum: number | null,
): string {
    if (maximum !== null && parsed > maximum) {
        return String(maximum);
    }
    return valueText;
}

function boundedPagesText(
    pagesText: string,
    pagesTotal: number | null,
): string {
    if (pagesTotal === null) {
        return boundedText(pagesText, null);
    }
    return boundedText(pagesText, roundedPages(pagesTotal));
}

function boundedDraftOrEmpty(
    draft: TodayProgressDraft | null,
    pagesTotal: number | null,
): TodayProgressDraft {
    if (draft === null) {
        return EMPTY_PROGRESS_DRAFT;
    }
    return boundedTodayProgressDraft({ draft, pagesTotal });
}

/**
 * Return a TodayProgressDraft with pagesText and percentText bounded according to available total pages.
 * @example
 * boundedTodayProgressDraft({ draft: sampleDraft, pagesTotal: 10 })
 * { pagesText: '1/10', percentText: '10%' }
 * @param {{draft: TodayProgressDraft, pagesTotal: number | null}} {{options}} - Options containing the draft to bound and an optional total pages value.
 * @returns {{TodayProgressDraft}} Bounded TodayProgressDraft with normalized pagesText and percentText.
 **/
export function boundedTodayProgressDraft(options: {
    draft: TodayProgressDraft;
    pagesTotal: number | null;
}): TodayProgressDraft {
    return {
        pagesText: boundedPagesText(
            options.draft.pagesText,
            options.pagesTotal,
        ),
        percentText: boundedPercentDraftText(options.draft.percentText),
    };
}

function derivedPagesPlaceholder(options: {
    currentPagesRead: number | null;
    pagesTotal: number | null;
    percentText: string;
}): string {
    const PERCENT = parseOptionalNumber(options.percentText);
    if (PERCENT === null || options.pagesTotal === null) {
        return formattedPagesValue(options.currentPagesRead);
    }
    return String(pagesFromPercent(PERCENT, options.pagesTotal));
}

/**
 * Compute display percent string either from currentPercent or derived from pagesText/pagesTotal.
 * @example
 * derivedPercentPlaceholder({ currentPercent: 50, pagesText: '3', pagesTotal: 10 })
 * 30%
 * @param {{Object}} {{options}} - Options containing currentPercent (number), pagesText (string), and pagesTotal (number|null).
 * @returns {{string}} Formatted percent string for display.
 **/
function derivedPercentPlaceholder(options: {
    currentPercent: number;
    pagesText: string;
    pagesTotal: number | null;
}): string {
    const PAGES = parseOptionalNumber(options.pagesText);
    if (
        PAGES === null ||
        options.pagesTotal === null ||
        options.pagesTotal < 1
    ) {
        return formattedPercentValue(options.currentPercent);
    }
    return String(percentFromPages(PAGES, options.pagesTotal));
}

function pagesMaxText(pagesTotal: number | null): string {
    if (pagesTotal === null) {
        return EMPTY_TEXT;
    }
    return String(roundedPages(pagesTotal));
}

/**
 * Builds the editable values and reciprocal hints for Today progress.
 * @param options - Saved progress, page total, and optional live draft.
 * @returns Input values, placeholders, and the page-input maximum.
 */
export function buildTodayProgressInputViewModel(options: {
    currentPagesRead: number | null;
    currentPercent: number;
    draft: TodayProgressDraft | null;
    pagesTotal: number | null;
}): TodayProgressInputViewModel {
    const DRAFT = boundedDraftOrEmpty(options.draft, options.pagesTotal);
    return {
        pagesMax: pagesMaxText(options.pagesTotal),
        pagesPlaceholder: derivedPagesPlaceholder({
            currentPagesRead: options.currentPagesRead,
            pagesTotal: options.pagesTotal,
            percentText: DRAFT.percentText,
        }),
        pagesText: DRAFT.pagesText,
        percentPlaceholder: derivedPercentPlaceholder({
            currentPercent: options.currentPercent,
            pagesText: DRAFT.pagesText,
            pagesTotal: options.pagesTotal,
        }),
        percentText: DRAFT.percentText,
    };
}

export function formatPagesTotalText(pagesTotal: number | null): string {
    if (pagesTotal === null) {
        return UNKNOWN_PAGES_TOTAL;
    }
    return String(roundedPages(pagesTotal));
}

/**
 * Normalize a pages-text input into a validated page count or an error.
 * @example
 * normalizedPagesValue({ currentPagesRead: 10, pagesText: "42", pagesTotal: 100 })
 * { error: "", value: 42 }
 * @param {{ {currentPagesRead: number | null; pagesText: string; pagesTotal: number | null} }} {{options}} - Options object containing currentPagesRead, the raw pagesText input, and optional pagesTotal.
 * @returns {{ {error: string; value: number | null} }} Return object with an error message (EMPTY_TEXT when no error) and the normalized page number or null.
 **/
export function normalizedPagesValue(options: NormalizedPagesValueOptions): {
    error: string;
    value: number | null;
} {
    if (isBlankText(options.pagesText)) {
        return currentPagesValue(options.currentPagesRead);
    }
    const PARSED = parseOptionalNumber(options.pagesText);
    if (PARSED === null) {
        return invalidPagesValue("Page reached must be a number.");
    }
    return validatedPagesValue(roundedPages(PARSED), options.pagesTotal);
}

function currentPagesValue(currentPagesRead: number | null): {
    error: string;
    value: number | null;
} {
    return {
        error: EMPTY_TEXT,
        value: currentPagesRead,
    };
}

function invalidPagesValue(error: string): {
    error: string;
    value: null;
} {
    return { error, value: null };
}

function pagesValueError(pages: number, pagesTotal: number | null): string {
    if (pages < MIN_PROGRESS) {
        return "Page reached cannot be negative.";
    }
    if (pagesTotal !== null && pages > roundedPages(pagesTotal)) {
        return "Page reached cannot be more than the book's total pages.";
    }
    return EMPTY_TEXT;
}

function validatedPagesValue(
    pages: number,
    pagesTotal: number | null,
): {
    error: string;
    value: number | null;
} {
    const ERROR = pagesValueError(pages, pagesTotal);
    if (ERROR !== EMPTY_TEXT) {
        return invalidPagesValue(ERROR);
    }
    return { error: EMPTY_TEXT, value: pages };
}

import type {
    BookLookupItem,
    NumericLike,
    ProgressField,
    ProgressSyncInputs,
} from "../../types/types.ts";
import {
    pagesFromPercent,
    percentFromPages,
    roundedProgressPercent,
} from "../books/progress-rounding.ts";
import { lookupLanguageLabel } from "./language.ts";

/**
 * Parses a numeric-like input into a non-negative integer.
 * @param raw - String/number-like value from form fields.
 * @returns Rounded integer, clamped at zero for invalid or negative input.
 */
function toInt(raw: NumericLike): number {
    const N = Number(raw);
    if (Number.isFinite(N)) {
        return Math.max(0, Math.round(N));
    }
    return 0;
}

/**
 * Builds a user-facing description for a selected lookup result.
 * @param item - Selected lookup item.
 * @returns Description text including source/author/year/edition language when available.
 */
export function describeLookup(item: BookLookupItem): string {
    const BITS = [
        item.source,
        item.author,
        item.year,
        lookupLanguageLabel(item.language),
    ]
        .map((value) => String(value ?? "").trim())
        .filter((bit) => bit.length > 0);

    if (BITS.length > 0) {
        return `Selected from ${BITS.join(" · ")}`;
    }
    return "Selected from lookup results.";
}

/**
 * Returns note text to save alongside a picked lookup result.
 * @param item - Selected lookup item.
 * @returns Saved note text describing the lookup source.
 */
export function noteFromLookup(item: BookLookupItem): string {
    return describeLookup(item);
}

/**
 * Keeps pages-read and progress inputs in sync after one of them changes.
 * @param form - Inputs participating in pages/progress synchronization.
 * @param changedField - Field that initiated the update.
 */
export function syncProgressAndPages(
    form: ProgressSyncInputs,
    changedField: ProgressField,
): void {
    const { pagesTotalInput, pagesReadInput, progressInput } = form;
    const TOTAL = toInt(pagesTotalInput.value);
    if (TOTAL <= 0) {
        return;
    }
    if (changedField === "pages") {
        const PAGES_READ = Math.min(toInt(pagesReadInput.value), TOTAL);
        if (PAGES_READ !== toInt(pagesReadInput.value)) {
            pagesReadInput.value = String(PAGES_READ);
        }
        progressInput.value = String(percentFromPages(PAGES_READ, TOTAL));
        return;
    }
    const PROGRESS = roundedProgressPercent(
        Math.min(100, Math.max(0, Number(progressInput.value))),
    );
    // Left as typed when already in range, so "33.0" can become "33.05".
    if (Number(progressInput.value) !== PROGRESS) {
        progressInput.value = String(PROGRESS);
    }
    pagesReadInput.value = String(pagesFromPercent(PROGRESS, TOTAL));
}

/** Describes where a Today session is expected to leave the reader. */
import type { TodayCarouselActiveItem } from "./today_carousel_model.ts";
import type { ProgressUnit } from "./today_carousel_state.ts";

type SessionEstimate = Pick<
    TodayCarouselActiveItem,
    | "afterPagesRead"
    | "afterPercent"
    | "pagesRead"
    | "pagesTotal"
    | "progressPercent"
>;

interface AfterSessionSummary {
    /** Distance covered, such as "+16 pages"; empty when there is none. */
    readonly gain: string;
    /** Page or percentage reached. */
    readonly value: string;
}

/** Rounds an estimate to one decimal place; more would overstate it. */
function roundedPercent(percent: number): number {
    return Math.round(percent * 10) / 10;
}

function pagesGain(pages: number): string {
    if (pages <= 0) {
        return "";
    }
    if (pages === 1) {
        return "+1 page";
    }
    return `+${pages} pages`;
}

function percentGain(percent: number): string {
    const ROUNDED = roundedPercent(percent);
    if (ROUNDED <= 0) {
        return "";
    }
    return `+${ROUNDED}%`;
}

/** Summarizes the end of a session in the chosen unit, or in percent without pages. */
export function afterSessionSummary(
    estimate: SessionEstimate,
    unit: ProgressUnit,
): AfterSessionSummary {
    if (unit === "percent" || estimate.afterPagesRead === null) {
        return {
            gain: percentGain(estimate.afterPercent - estimate.progressPercent),
            value: `${roundedPercent(estimate.afterPercent)}%`,
        };
    }
    return {
        gain: pagesGain(estimate.afterPagesRead - (estimate.pagesRead ?? 0)),
        value: String(estimate.afterPagesRead),
    };
}

/** Where the ruler marks the end of the session, or null when nothing is ahead. */
export function projectedPercent(estimate: SessionEstimate): number | null {
    if (estimate.afterPercent <= estimate.progressPercent) {
        return null;
    }
    return Math.min(estimate.afterPercent, 100);
}

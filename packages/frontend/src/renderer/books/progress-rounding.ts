/**
 * Rounds reading progress without ever rounding an unfinished book up to
 * finished, because 100 percent marks a book as Read.
 */

const COMPLETE_PERCENT = 100;
const PERCENT_SCALE = 10;
const LARGEST_UNFINISHED_PERCENT = 99.9;

/**
 * Rounds a percentage to one decimal place.
 * @param percent - Exact progress from 0 to 100.
 * @returns Rounded percentage; 100 only when the input is complete.
 */
export function roundedProgressPercent(percent: number): number {
    if (percent >= COMPLETE_PERCENT) {
        return COMPLETE_PERCENT;
    }
    return Math.min(
        LARGEST_UNFINISHED_PERCENT,
        Math.round(percent * PERCENT_SCALE) / PERCENT_SCALE,
    );
}

/**
 * Converts pages read into a rounded percentage.
 * @param pagesRead - Pages read.
 * @param pagesTotal - Positive page count.
 * @returns Rounded percentage; 100 only when every page is read.
 */
export function percentFromPages(
    pagesRead: number,
    pagesTotal: number,
): number {
    return roundedProgressPercent((pagesRead / pagesTotal) * COMPLETE_PERCENT);
}

/**
 * Converts a percentage into whole pages read.
 * @param percent - Progress from 0 to 100.
 * @param pagesTotal - Positive page count.
 * @returns Pages read; the full count only when the percentage is complete.
 */
export function pagesFromPercent(percent: number, pagesTotal: number): number {
    if (percent >= COMPLETE_PERCENT) {
        return pagesTotal;
    }
    return Math.min(
        pagesTotal - 1,
        Math.round((percent / COMPLETE_PERCENT) * pagesTotal),
    );
}

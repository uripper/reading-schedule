/**
 * Rounds reading progress without ever rounding an unfinished book up to
 * finished, because 100 percent marks a book as Read.
 */

const COMPLETE_PERCENT = 100;
const PERCENT_SCALE = 100;
const LARGEST_UNFINISHED_PERCENT = 99.99;

/**
 * Rounds a percentage to two decimal places.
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

/**
 * Chooses the percentage that belongs with a saved page. A percentage entered
 * by the reader can fall between whole pages, so it stands while it still
 * leads to that page.
 * @param pagesRead - Page reached.
 * @param pagesTotal - Positive page count.
 * @param percent - Percentage saved beside the page.
 * @returns The saved percentage, or the page's own when the two disagree.
 */
export function percentMatchingPages(
    pagesRead: number,
    pagesTotal: number,
    percent: number,
): number {
    if (pagesFromPercent(percent, pagesTotal) === pagesRead) {
        return roundedProgressPercent(percent);
    }
    return percentFromPages(pagesRead, pagesTotal);
}

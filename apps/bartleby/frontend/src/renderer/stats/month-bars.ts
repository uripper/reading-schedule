/** Sizes the finish timeline's bars. */

export interface MonthBar {
    readonly count: number;
    readonly finished: number;
    readonly projected: number;
    /** Height as a share of the busiest month's. */
    readonly share: number;
}

/**
 * One bar per month.
 * @param totals - Books finished or projected to finish in each month.
 * @param finished - Books already finished in each month.
 */
export function monthBars(
    totals: readonly number[],
    finished: readonly number[],
): MonthBar[] {
    const busiest = Math.max(...totals, 1);
    return totals.map((count, month) => {
        const done = finished[month] ?? 0;
        return {
            count,
            finished: done,
            projected: count - done,
            share: count / busiest,
        };
    });
}

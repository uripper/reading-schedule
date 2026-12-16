/** Formats the metrics beside the Today heading and the itinerary. */
const ZERO_COUNT = 0;
const SINGLE_DAY_COUNT = 1;

/**
 * Normalizes count-like values to non-negative integers.
 * @param valueRaw - Raw count value.
 * @returns Non-negative integer count.
 */
function nonNegativeCount(valueRaw: number): number {
    const VALUE = Number(valueRaw);
    if (!Number.isFinite(VALUE)) {
        return ZERO_COUNT;
    }
    const INTEGER = Math.floor(VALUE);
    if (INTEGER < ZERO_COUNT) {
        return ZERO_COUNT;
    }
    return INTEGER;
}

/**
 * Bounds completed-session count within scheduled-session range.
 * @param completedSessionsRaw - Completed session count.
 * @param scheduledSessionsRaw - Scheduled session count.
 * @returns Completed count clamped to [0, scheduled].
 */
function boundedCompletedSessions(
    completedSessionsRaw: number,
    scheduledSessionsRaw: number,
): number {
    const SCHEDULED = nonNegativeCount(scheduledSessionsRaw);
    const COMPLETED = nonNegativeCount(completedSessionsRaw);
    return Math.min(COMPLETED, SCHEDULED);
}

/**
 * Formats the reading streak beside the Today heading.
 * @param streakDaysRaw - Current streak day count.
 * @returns Streak length in days.
 */
export function formatStreakText(streakDaysRaw: number): string {
    const STREAK_DAYS = nonNegativeCount(streakDaysRaw);
    if (STREAK_DAYS === SINGLE_DAY_COUNT) {
        return "1 day";
    }
    return `${STREAK_DAYS} days`;
}

/**
 * Formats today's minutes against the daily goal.
 * @param todayMinutes - Minutes logged today.
 * @param goalMinutes - Daily goal minutes.
 * @returns Goal progress text.
 */
export function formatGoalText(
    todayMinutes: number,
    goalMinutes: number,
): string {
    return `${todayMinutes} / ${goalMinutes} min`;
}

/**
 * Formats how many of today's sessions are complete.
 * @param completedSessionsRaw - Completed sessions count.
 * @param scheduledSessionsRaw - Scheduled sessions count.
 * @returns Session count text.
 */
export function formatHeaderSessionsText(
    completedSessionsRaw: number,
    scheduledSessionsRaw: number,
): string {
    const SCHEDULED = nonNegativeCount(scheduledSessionsRaw);
    const COMPLETED = boundedCompletedSessions(
        completedSessionsRaw,
        scheduledSessionsRaw,
    );
    return `${COMPLETED} / ${SCHEDULED} sessions`;
}

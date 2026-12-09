import type { OtherWorkspacesState } from "./types_app_shared.js";
import type { Book, BookStatus } from "./types_books.js";
import type { Session } from "./types_core.js";
import type { PlannerResult } from "./types_planner.js";

export type StatusBreakdown = Record<BookStatus, number>;

export interface StatsSnapshot {
    activeDaysYear: number;
    averageProgressPercent: number;
    booksStartedCount: number;
    completedSessionsToDate: number;
    completionRatePercent: number;
    currentStreakDays: number;
    finishedThisYearCount: number;
    /** Books already read in each month, without planned finishes. */
    monthlyFinished: number[];
    /** Books already read plus planned finishes in each month. */
    monthlyFinishes: number[];
    plannedFinishCount: number;
    projectedFinishCount: number;
    readingMinutesYear: number;
    scheduledSessionsToDate: number;
    statusBreakdown: StatusBreakdown;
    totalBooks: number;
    year: number;
}

export interface SnapshotInputs extends OtherWorkspacesState {
    books: Book[];
    dailyGoalMinutes?: number;
    lastResult: PlannerResult | null;
    scheduleCompletions: Record<string, boolean>;
    sessions: Session[];
}

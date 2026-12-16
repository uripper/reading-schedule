/**
 * Tracks reading done in the workspaces that are not open, because one daily
 * goal and streak cover all of them.
 *
 * Only the open workspace's reading changes, so the rest is re-read when the
 * catalog changes: after a switch, a book transfer, or a workspace edit.
 */
import type {
    DayMinutesMap,
    LoadedPlannerState,
    WorkspaceApi,
    WorkspaceId,
} from "../../types/types.ts";
import {
    combinedDayMinutes,
    dayMinutesFromActivity,
} from "../activity/day-minutes.ts";
import { normalizeScheduleCompletions } from "../app/experience/schedule_completions.ts";
import {
    readLoadedResult,
    readRawCompletions,
    readRawSessions,
    sessionInputs,
    toSavedRecord,
} from "../app/load_state_compat.ts";
import { normalizeSessions } from "../sessions/normalize.ts";
import {
    activeWorkspaceId,
    onWorkspaceCatalogChanged,
} from "./workspace-store.ts";

interface WorkspaceActivityArgs {
    addLog(this: void, message: string): void;
    api: Pick<WorkspaceApi, "snapshots">;
    /** Redraws the goal and streak once other workspaces have been read. */
    onChanged(this: void): void;
}

/** Saved minutes per day of every workspace, including the open one. */
let minutesByWorkspace = new Map<WorkspaceId, DayMinutesMap>();

function savedMinutes(state: LoadedPlannerState): DayMinutesMap {
    const RECORD = toSavedRecord(state);
    return dayMinutesFromActivity({
        lastResult: readLoadedResult(state, RECORD),
        scheduleCompletions: normalizeScheduleCompletions(
            readRawCompletions(state, RECORD),
        ),
        sessions: normalizeSessions(
            sessionInputs(readRawSessions(state, RECORD)),
        ),
        year: null,
    });
}

/** Minutes read per day in every workspace except the open one. */
export function otherWorkspacesMinutes(): DayMinutesMap {
    const OPEN_ID = activeWorkspaceId();
    return combinedDayMinutes(
        [...minutesByWorkspace]
            .filter(([workspaceId]) => workspaceId !== OPEN_ID)
            .map(([, minutes]) => minutes),
    );
}

/**
 * Reads other workspaces now and whenever the catalog changes.
 * @param args - Workspace host, log, and redraw callback.
 * @returns Stops tracking.
 */
export function bindWorkspaceActivity(args: WorkspaceActivityArgs): () => void {
    let latestRead = 0;
    const READ = async (): Promise<void> => {
        latestRead += 1;
        const CURRENT_READ = latestRead;
        const ENTRIES = await args.api.snapshots();
        if (CURRENT_READ !== latestRead) {
            return;
        }
        minutesByWorkspace = new Map(
            ENTRIES.map(({ state, summary }) => [
                summary.id,
                savedMinutes(state),
            ]),
        );
        args.onChanged();
    };
    const REFRESH = (): void => {
        READ().catch((): void => {
            args.addLog(
                "Could not read other workspaces, so today's minutes may be incomplete.",
            );
        });
    };
    REFRESH();
    const UNSUBSCRIBE = onWorkspaceCatalogChanged(REFRESH);
    return (): void => {
        UNSUBSCRIBE();
        minutesByWorkspace = new Map();
    };
}

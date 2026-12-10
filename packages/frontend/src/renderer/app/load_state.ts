import type {
    FeatureFlags,
    InitialDataSource,
    LoadedPlannerState,
    LoadStateArgs,
    PlannerApi,
    PlannerStateLoadResult,
    Preferences,
} from "../../types/types.ts";
import { normalizeSessions } from "../sessions/normalize.ts";
import { normalizeScheduleCompletions } from "./experience/schedule_completions.ts";
import {
    readFeatureFlags,
    readLoadedResult,
    readRawCompletions,
    readRawSessions,
    sessionInputs,
    toSavedRecord,
} from "./load_state_compat.ts";
import { withoutUntouchedSamples } from "./placeholder-books.ts";

/**
 * Checks whether loaded state already contains full bootstrapping data.
 * @param source - Saved planner state returned from persistence.
 * @returns True when settings and books are both present.
 */
function hasInitialSettingsAndBooks(
    source: LoadedPlannerState | null | undefined,
): source is InitialDataSource {
    if (source === null || source === undefined) {
        return false;
    }
    if (source.settings === undefined) {
        return false;
    }
    if (source.books === undefined) {
        return false;
    }
    return true;
}

/**
 * Resolves initial boot source from saved state or sample fallback.
 * @param plannerApi - Planner API with sample data support.
 * @param saved - Loaded state from persistence.
 * @returns Settings and books used to initialize the UI.
 */
async function resolveInitialSource(
    plannerApi: Pick<PlannerApi, "sample">,
    saved: LoadedPlannerState | null | undefined,
): Promise<{ source: InitialDataSource; removedPlaceholderBooks: boolean }> {
    if (hasInitialSettingsAndBooks(saved)) {
        const HAS_SAMPLES = saved.books?.some((book) =>
            book.book_id.startsWith("sample-"),
        );
        if (!HAS_SAMPLES) {
            return { source: saved, removedPlaceholderBooks: false };
        }
        const SAMPLE = await plannerApi.sample();
        const CLEANED = withoutUntouchedSamples(saved, SAMPLE.books);
        return {
            source: { ...saved, books: CLEANED.books },
            removedPlaceholderBooks: CLEANED.removed > 0,
        };
    }
    const SAMPLE = await plannerApi.sample();
    return {
        source: { settings: SAMPLE.settings, books: [] },
        removedPlaceholderBooks: false,
    };
}

/**
 * Logs the persistence source path used for this load operation.
 * @param loadResult - Structured load result metadata.
 * @param addLog - Optional log sink for user-visible diagnostics.
 */
function appendLoadSourceLog(
    loadResult: PlannerStateLoadResult,
    addLog: LoadStateArgs["addLog"] | undefined,
): void {
    if (typeof addLog !== "function") {
        return;
    }
    let sourceMessage: string = loadResult.source;
    if (
        typeof loadResult.sourcePath === "string" &&
        loadResult.sourcePath.length > 0
    ) {
        sourceMessage = `${sourceMessage} (${loadResult.sourcePath})`;
    }
    addLog(`State load source: ${sourceMessage}`);
    if (
        typeof loadResult.warningMessage === "string" &&
        loadResult.warningMessage.length > 0
    ) {
        addLog(loadResult.warningMessage);
    }
}

/**
 * Publishes recovery status messages for backup/journal/fresh reset loads.
 * @param loadResult - Structured load result metadata.
 * @param setStatus - Status sink for user-visible warnings.
 */
function reportRecoveryStatus(
    loadResult: PlannerStateLoadResult,
    setStatus: LoadStateArgs["setStatus"],
): void {
    if (loadResult.source === "json_backup") {
        setStatus(
            "Recovered saved data from backup copy. Recent unsaved changes may be missing.",
            true,
        );
        return;
    }
    if (loadResult.source === "sqlite_journal_replay") {
        setStatus(
            "Recovered saved data from journal replay after storage corruption.",
            true,
        );
        return;
    }
    if (loadResult.warningCode === "STATE_WRITE_BLOCKED") {
        setStatus(
            loadResult.warningMessage ??
                "Saved data needs a newer Bartleby. Changes will not be saved.",
            true,
        );
        return;
    }
    if (
        loadResult.source === "fresh" &&
        loadResult.warningCode === "STATE_RESET_FRESH"
    ) {
        setStatus("Saved state was unreadable. Started with fresh data.", true);
    }
}

/**
 * Indicates whether current load used the JSON migration path.
 * @param loadResult - Structured load result metadata.
 * @returns True when migration info should be logged.
 */
function didMigrateFromJson(loadResult: PlannerStateLoadResult): boolean {
    if (loadResult.warningCode === "MIGRATED_JSON_TO_SQLITE") {
        return true;
    }
    if (loadResult.source === "json_primary") {
        return true;
    }
    if (loadResult.source === "json_backup") {
        return true;
    }
    return false;
}

/**
 * Emits recovery status/log output based on persistence load source metadata.
 * @param loadResult - Structured load result from persistence facade.
 * @param args - Runtime wiring for status/log output.
 */
function reportLoadRecovery(
    loadResult: PlannerStateLoadResult,
    args: Pick<LoadStateArgs, "setStatus" | "addLog">,
): void {
    appendLoadSourceLog(loadResult, args.addLog);
    reportRecoveryStatus(loadResult, args.setStatus);
    if (didMigrateFromJson(loadResult) && typeof args.addLog === "function") {
        args.addLog("Migrated saved data from JSON storage to SQLite.");
    }
}

/**
 * Applies settings, books, and completion maps to runtime state.
 * @param saved - Loaded state from persistence.
 * @param source - Initial source containing settings and books.
 * @param args - Runtime wiring for state setters and normalizers.
 */
function applyLoadedData(
    saved: LoadedPlannerState | null | undefined,
    source: InitialDataSource,
    args: LoadStateArgs,
): void {
    const SAVED_RECORD = toSavedRecord(saved);
    args.fillSettings(source.settings);
    args.fillBooks(source.books);
    args.setScheduleCompletions(
        args.normalizeScheduleCompletions(
            readRawCompletions(saved, SAVED_RECORD),
        ),
    );
    args.setBlockedDayBooks(
        normalizeScheduleCompletions(
            saved?.blocked_day_books as
                | Record<string, string | number | boolean | null | undefined>
                | undefined,
        ),
    );
}

/**
 * Applies sessions and last result, then refreshes Today view state.
 * @param saved - Loaded state from persistence.
 * @param args - Runtime wiring for session/result setters.
 */
function applySessionAndResultData(
    saved: LoadedPlannerState | null | undefined,
    args: LoadStateArgs,
): void {
    const SAVED_RECORD = toSavedRecord(saved);
    const SESSIONS = normalizeSessions(
        sessionInputs(readRawSessions(saved, SAVED_RECORD)),
    );
    const LOADED_RESULT = readLoadedResult(saved, SAVED_RECORD);
    args.setSessions(SESSIONS);
    args.applyLoadedResult(LOADED_RESULT);
    args.updateTodayView();
}

/**
 * Applies normalized preference data to UI controls and document styles.
 * @param args - Runtime wiring for preference/feature UI application.
 * @param preferences - Normalized user preferences.
 * @param featureFlags - Normalized feature flags.
 */
function applyExperienceData(
    args: LoadStateArgs,
    preferences: Preferences,
    featureFlags: FeatureFlags,
): void {
    args.fillPreferencesUI(preferences, featureFlags);
    args.applyPreferencesToDocument(preferences);
}

/**
 * Applies one planner snapshot to the running UI and runtime state. Used for the
 * startup load and for workspace switches, so both rebuild identical derived state.
 * @param saved - Snapshot to apply; sample data fills in when it cannot boot alone.
 * @param args - Runtime dependencies for normalizing and applying state.
 */
export async function applySavedPlannerState(
    saved: LoadedPlannerState | null | undefined,
    args: LoadStateArgs,
): Promise<boolean> {
    const SAVED_RECORD = toSavedRecord(saved);
    const INITIAL = await resolveInitialSource(args.plannerApi, saved);
    applyLoadedData(saved, INITIAL.source, args);
    const PREFERENCES = args.normalizePreferences(saved?.preferences ?? {});
    const FEATURE_FLAGS = args.normalizeFeatureFlags(
        readFeatureFlags(saved, SAVED_RECORD),
    );
    args.setPreferences(PREFERENCES);
    args.setFeatureFlags(FEATURE_FLAGS);
    applyExperienceData(args, PREFERENCES, FEATURE_FLAGS);
    applySessionAndResultData(saved, args);
    return INITIAL.removedPlaceholderBooks;
}

/**
 * Loads persisted planner state and applies it to the running UI/runtime state.
 * @param args - Runtime dependencies for loading, normalizing, and applying state.
 * @returns Promise that resolves after load/init flow finishes.
 */
export async function loadInitialData(args: LoadStateArgs): Promise<void> {
    try {
        const LOAD_RESULT = await args.plannerApi.loadState();
        const SAVED = LOAD_RESULT.state;
        reportLoadRecovery(LOAD_RESULT, args);
        const REMOVED_PLACEHOLDER_BOOKS = await applySavedPlannerState(
            SAVED,
            args,
        );
        args.onLoaded(SAVED, LOAD_RESULT, REMOVED_PLACEHOLDER_BOOKS);
    } catch (error) {
        const ErrorMessage = `Failed to load initial data. \n ${String(error)}`;
        args.setStatus(ErrorMessage, true);
    }
}

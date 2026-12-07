/** Coordinates automatic planning and applies only current generation results. */
import type {
    ApplyPlannedDataArgs,
    AutoPlanRun,
    AutoPlanRunner,
    AutoPlanState,
    PlanController,
    PlanControllerArgs,
    PlannerResult,
    PlannerRunData,
    ReplanPolicy,
    RunAutoPlanFactoryArgs,
    RunPlanGenerationArgs,
} from "../../types/types.ts";
import { missedDeadlinesMessage } from "../books/deadline-status.ts";
import { createAutoPlanScheduler } from "./plan-auto-scheduler.ts";
import { replanPolicy } from "./plan-replan-policy.ts";
import { runPlanGeneration } from "./plan.ts";
import {
    applyLoadedResult,
    applyPlannedData,
} from "./plan_controller_apply.ts";
import { rowsForOpenBooks } from "./schedule-closed-books.ts";

const AUTO_PLAN_GENERATING_MESSAGE = "Updating Schedule";
const AUTO_PLAN_SUCCESS_ANNOUNCEMENT = "";
const DEFAULT_LAST_RESULT: PlannerResult = {
    created_at: "",
    schedule: [],
    summary: null,
};

function autoPlanApplyArgs(
    args: RunAutoPlanFactoryArgs,
    data: PlannerRunData,
    policy: ReplanPolicy,
): ApplyPlannedDataArgs {
    return {
        ...args,
        data,
        preservationMode: policy.preservationMode,
    };
}

/** Propagates persistence failure without discarding the generated in-memory plan. */
async function applyAutoPlanSuccess(
    args: RunAutoPlanFactoryArgs,
    data: PlannerRunData,
    policy: ReplanPolicy,
): Promise<boolean> {
    return await applyPlannedData(autoPlanApplyArgs(args, data, policy));
}

/** Preserves the save outcome across the generation callback boundary. */
function createAutoPlanSuccessHandler(
    args: RunAutoPlanFactoryArgs,
    policy: ReplanPolicy,
): (data: PlannerRunData) => Promise<boolean> {
    return async (data: PlannerRunData): Promise<boolean> =>
        await applyAutoPlanSuccess(args, data, policy);
}

function autoPlanGenerationArgs(
    args: RunAutoPlanFactoryArgs,
    run: AutoPlanRun,
    policy: ReplanPolicy,
): RunPlanGenerationArgs {
    return {
        ...args,
        deadlineWarning: (): string =>
            missedDeadlinesMessage(
                args.collectAllBooks(),
                args.getLastResult()?.schedule ?? [],
            ),
        isRunCurrent: (): boolean =>
            autoPlanRunIsCurrent(args.state, run.version),
        minimumStartDate: policy.minimumStartDate,
        onSuccess: createAutoPlanSuccessHandler(args, policy),
        settingsOverrides: policy.settingsOverrides,
        statusGeneratingMessage: AUTO_PLAN_GENERATING_MESSAGE,
        statusSuccessMessage: policy.statusSuccessMessage,
        successAnnouncement: AUTO_PLAN_SUCCESS_ANNOUNCEMENT,
    };
}

async function executeAutoPlan(
    args: RunAutoPlanFactoryArgs,
    run: AutoPlanRun,
): Promise<void> {
    const COMPLETIONS = args.getScheduleCompletions();
    const LIBRARY_BOOKS = args.collectAllBooks();
    const POLICY = replanPolicy({
        blockedDayBooks: args.getBlockedDayBooks(),
        completions: COMPLETIONS,
        explicitToday: run.explicitToday,
        libraryBooks: LIBRARY_BOOKS,
        previousRows: rowsForOpenBooks({
            completions: COMPLETIONS,
            libraryBooks: LIBRARY_BOOKS,
            rows: args.getLastResult()?.schedule ?? [],
        }),
    });
    await runPlanGeneration(autoPlanGenerationArgs(args, run, POLICY));
}

function markAutoPlanQueued(
    state: AutoPlanState,
    explicitToday: boolean,
): void {
    const STATE = state;
    STATE.autoRunPending = true;
    STATE.autoRunVersion += 1;
    if (explicitToday) {
        STATE.replanTodayPending = true;
    }
}

function startAutoPlanRun(state: AutoPlanState): AutoPlanRun {
    const STATE = state;
    STATE.activeRunCount += 1;
    STATE.autoRunInFlight = true;
    STATE.autoRunPending = false;
    return {
        explicitToday: STATE.replanTodayPending,
        version: STATE.autoRunVersion,
    };
}

/** Ends a run. A superseded Replan Today stays pending for the run replacing it. */
function finalizeAutoPlanRun(state: AutoPlanState, run: AutoPlanRun): void {
    const STATE = state;
    if (autoPlanRunIsCurrent(STATE, run.version)) {
        STATE.replanTodayPending = false;
    }
    STATE.activeRunCount = Math.max(0, STATE.activeRunCount - 1);
    if (STATE.activeRunCount > 0) {
        return;
    }
    STATE.autoRunInFlight = false;
}

function autoPlanRunIsCurrent(
    state: AutoPlanState,
    runVersion: number,
): boolean {
    return state.autoRunVersion === runVersion;
}

function autoPlanState(): AutoPlanState {
    return {
        activeRunCount: 0,
        autoRunInFlight: false,
        autoRunPending: false,
        autoRunVersion: 0,
        replanTodayPending: false,
    };
}

function createRunAutoPlan(args: RunAutoPlanFactoryArgs): () => Promise<void> {
    const STATE = args.state;
    return async (): Promise<void> => {
        const RUN_CONTEXT = startAutoPlanRun(STATE);
        try {
            await executeAutoPlan(args, RUN_CONTEXT);
        } finally {
            finalizeAutoPlanRun(STATE, RUN_CONTEXT);
        }
    };
}

/** Makes every queued or in-flight run stale so its result is never applied. */
function invalidateAutoPlanRuns(state: AutoPlanState): void {
    const STATE = state;
    STATE.autoRunVersion += 1;
    STATE.autoRunPending = false;
    STATE.replanTodayPending = false;
}

function createAutoPlanRunner(args: PlanControllerArgs): AutoPlanRunner {
    const SCHEDULER = createAutoPlanScheduler(args.addLog, args.setStatus);
    const RUN_AUTO_PLAN_ARGS = {
        ...args,
        scheduleAutoPlan: SCHEDULER.schedule,
        state: autoPlanState(),
    };
    const RUN_AUTO_PLAN = createRunAutoPlan(RUN_AUTO_PLAN_ARGS);
    const QUEUE = (explicitToday: boolean): void => {
        markAutoPlanQueued(RUN_AUTO_PLAN_ARGS.state, explicitToday);
        SCHEDULER.schedule(RUN_AUTO_PLAN);
    };
    return {
        invalidatePendingRuns: (): void => {
            SCHEDULER.cancel();
            invalidateAutoPlanRuns(RUN_AUTO_PLAN_ARGS.state);
        },
        queueAutoPlan: (): void => {
            QUEUE(false);
        },
        replanToday: (): void => {
            QUEUE(true);
        },
    };
}

function applySavedResult(
    args: PlanControllerArgs,
    savedResult: PlannerResult | null,
): void {
    applyLoadedResult({
        addLog: args.addLog,
        defaultLastResult: DEFAULT_LAST_RESULT,
        renderCalendar: args.renderCalendar,
        savedResult,
        setBookScheduleRows: args.setBookScheduleRows,
        setLastResult: args.setLastResult,
        totalsFromSummary: args.totalsFromSummary,
    });
}

export function createPlanController(
    root0: PlanControllerArgs,
): PlanController {
    const AUTO_PLAN_RUNNER = createAutoPlanRunner(root0);
    return {
        applyLoadedResult: (savedResult: PlannerResult | null): void => {
            applySavedResult(root0, savedResult);
        },
        invalidatePendingRuns: AUTO_PLAN_RUNNER.invalidatePendingRuns,
        queueAutoPlan: AUTO_PLAN_RUNNER.queueAutoPlan,
        replanToday: AUTO_PLAN_RUNNER.replanToday,
    };
}

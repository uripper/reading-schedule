/** Pure changes to all of Oblomov's locally saved data. */
import type { Backup } from "./backup.ts";
import {
    addValue,
    setCheck,
    setSkip,
    setValue,
    stopTimer,
    timerDay,
    tickLevel,
    toggleStep,
} from "./log.ts";
import { setPlan } from "./plans.ts";
import { extendStart } from "./schedule.ts";
import type { Aspiration, Chain, Habit, HabitDay } from "./types.ts";
import { asOf } from "./versions.ts";

export type AppState = Backup & {
    timers: Record<string, number>;
    collapsed: string[];
};
export const initialState: AppState = {
    habits: [],
    log: {},
    chains: [],
    aspirations: [],
    doneSteps: {},
    timers: {},
    collapsed: [],
};
const upsert = <T extends { id: string }>(items: T[], item: T): T[] =>
    items.some((old) => old.id === item.id)
        ? items.map((old) => (old.id === item.id ? item : old))
        : [...items, item];

export const saveHabit = (state: AppState, habit: Habit): AppState => ({
    ...state,
    habits: upsert(state.habits, habit),
});

export function deleteHabit(state: AppState, id: string): AppState {
    const log = { ...state.log };
    delete log[id];
    return {
        ...state,
        log,
        habits: state.habits.filter((h) => h.id !== id),
        chains: state.chains.map((chain) => ({
            ...chain,
            steps: chain.steps.filter(
                (step) => step.type !== "habit" || step.habitId !== id,
            ),
        })),
    };
}

function withLog(
    state: AppState,
    at: HabitDay,
    log: AppState["log"],
): AppState {
    return {
        ...state,
        log,
        habits: state.habits.map((h) =>
            h.id === at.habitId ? extendStart(h, at.day) : h,
        ),
    };
}

export function check(
    state: AppState,
    at: HabitDay & { level: number | null },
): AppState {
    const habit = state.habits.find((h) => h.id === at.habitId);
    if (!habit) {
        return state;
    }
    const log =
        asOf(habit, at.day).kind === "check"
            ? setCheck(state.log, at, at.level)
            : tickLevel(state.log, at, at.level);
    return withLog(state, at, log);
}

export const add = (
    state: AppState,
    at: HabitDay & { delta: number },
): AppState => withLog(state, at, addValue(state.log, at, at.delta));
export const setTotal = (
    state: AppState,
    at: HabitDay & { value: number },
): AppState => withLog(state, at, setValue(state.log, at, at.value));
export const skip = (
    state: AppState,
    at: HabitDay & { on: boolean },
): AppState => withLog(state, at, setSkip(state.log, at, at.on));
export const moveToTop = (state: AppState, id: string): AppState => ({
    ...state,
    habits: [
        ...state.habits.filter((h) => h.id === id),
        ...state.habits.filter((h) => h.id !== id),
    ],
});
export const restore = (_state: AppState, data: Backup): AppState => ({
    ...initialState,
    ...data,
});

export function fileUnderPlan(
    state: AppState,
    filing: { habitId: string; planId: string | null; newBehaviorId: string },
): AppState {
    const habit = state.habits.find((h) => h.id === filing.habitId);
    return habit
        ? { ...state, aspirations: setPlan(state.aspirations, habit, filing) }
        : state;
}

export const collapse = (
    state: AppState,
    choice: { groupId: string; on: boolean },
): AppState => ({
    ...state,
    collapsed: choice.on
        ? [...new Set([...state.collapsed, choice.groupId])]
        : state.collapsed.filter((id) => id !== choice.groupId),
});

export function toggleTimer(
    state: AppState,
    at: HabitDay & { now: number },
): AppState {
    const startedAt = state.timers[at.habitId];
    if (startedAt === undefined) {
        return { ...state, timers: { ...state.timers, [at.habitId]: at.now } };
    }
    const timers = { ...state.timers };
    delete timers[at.habitId];
    const day = timerDay(at.day, startedAt);
    return {
        ...withLog(
            state,
            { ...at, day },
            stopTimer(
                state.log,
                { ...at, day },
                { startedAt, stoppedAt: at.now },
            ),
        ),
        timers,
    };
}

export function discardTimer(state: AppState, id: string): AppState {
    const timers = { ...state.timers };
    delete timers[id];
    return { ...state, timers };
}

export const tickStep = (
    state: AppState,
    at: { day: string; stepId: string },
): AppState => ({
    ...state,
    doneSteps: toggleStep(state.doneSteps, at.day, at.stepId),
});
export const linkBehavior = (
    state: AppState,
    link: { aspirationId: string; behaviorId: string; habitId: string },
): AppState => ({
    ...state,
    aspirations: state.aspirations.map((a) =>
        a.id === link.aspirationId
            ? {
                  ...a,
                  behaviors: a.behaviors.map((b) =>
                      b.id === link.behaviorId
                          ? { ...b, habitId: link.habitId }
                          : b,
                  ),
              }
            : a,
    ),
});
export const rehearse = (state: AppState, id: string): AppState => ({
    ...state,
    habits: state.habits.map((h) =>
        h.id === id ? { ...h, rehearsals: h.rehearsals + 1 } : h,
    ),
});
export const saveChain = (state: AppState, chain: Chain): AppState => ({
    ...state,
    chains: upsert(state.chains, chain),
});
export const deleteChain = (state: AppState, id: string): AppState => ({
    ...state,
    chains: state.chains.filter((c) => c.id !== id),
});
export const saveAspiration = (
    state: AppState,
    aspiration: Aspiration,
): AppState => ({
    ...state,
    aspirations: upsert(state.aspirations, aspiration),
});
export const deleteAspiration = (state: AppState, id: string): AppState => ({
    ...state,
    aspirations: state.aspirations.filter((a) => a.id !== id),
});

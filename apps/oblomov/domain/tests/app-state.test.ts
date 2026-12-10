import { describe, expect, it } from "vite-plus/test";
import {
    add,
    check,
    collapse,
    deleteHabit,
    fileUnderPlan,
    initialState,
    restore,
    saveHabit,
    skip,
    toggleTimer,
} from "../src/app-state.ts";
import { makeHabit } from "./fixtures.ts";

const DAY = "2026-12-10";
const AT = { habitId: "h1", day: DAY };

describe("app state", () => {
    it("keeps measured value when a mixed level is ticked", () => {
        const habit = makeHabit({
            kind: "count",
            levels: [{ label: "One", target: 1, check: true }],
        });
        const measured = add(saveHabit(initialState, habit), {
            ...AT,
            delta: 4,
        });
        expect(check(measured, { ...AT, level: 0 }).log.h1?.[DAY]).toEqual({
            value: 4,
            level: 0,
        });
    });

    it("moves a habit start back when logging an earlier day", () => {
        const state = saveHabit(initialState, makeHabit({ startDate: DAY }));
        expect(
            add(state, { habitId: "h1", day: "2026-12-01", delta: 1 }).habits[0]
                ?.startDate,
        ).toBe("2026-12-01");
    });

    it("removes a deleted habit from logs and chain steps", () => {
        const state = {
            ...saveHabit(initialState, makeHabit()),
            log: { h1: { [DAY]: { value: 1 } } },
            chains: [
                {
                    id: "c",
                    name: "Morning",
                    steps: [{ id: "s", type: "habit" as const, habitId: "h1" }],
                },
            ],
        };
        const next = deleteHabit(state, "h1");
        expect(next.habits).toEqual([]);
        expect(next.log.h1).toBeUndefined();
        expect(next.chains[0]?.steps).toEqual([]);
    });
});

describe("app state plans and history", () => {
    it("files a habit under a plan and clears the old link", () => {
        const state = {
            ...saveHabit(initialState, makeHabit()),
            aspirations: [
                {
                    id: "a",
                    text: "Health",
                    behaviors: [
                        {
                            id: "b",
                            text: "Floss",
                            impact: null,
                            ease: null,
                            habitId: "h1",
                        },
                    ],
                },
                { id: "c", text: "Sleep", behaviors: [] },
            ],
        };
        const next = fileUnderPlan(state, {
            habitId: "h1",
            planId: "c",
            newBehaviorId: "new",
        });
        expect(next.aspirations[0]?.behaviors[0]?.habitId).toBeUndefined();
        expect(next.aspirations[1]?.behaviors[0]?.habitId).toBe("h1");
    });

    it("logs a stopped timer to its starting day", () => {
        const state = saveHabit(initialState, makeHabit({ kind: "timer" }));
        const now = new Date(2026, 11, 10, 12).getTime();
        const started = toggleTimer(state, { ...AT, now });
        const stopped = toggleTimer(started, { ...AT, now: now + 60_000 });
        expect(stopped.timers.h1).toBeUndefined();
        expect(stopped.log.h1?.[DAY]?.value).toBe(1);
    });

    it("restores backup data and resets local view state", () => {
        const previous = collapse(initialState, { groupId: "none", on: true });
        const next = restore(previous, {
            habits: [makeHabit()],
            log: {},
            chains: [],
            aspirations: [],
            doneSteps: {},
        });
        expect(next.habits).toHaveLength(1);
        expect(next.collapsed).toEqual([]);
        expect(next.timers).toEqual({});
    });

    it("marks and clears a skipped day", () => {
        const state = saveHabit(initialState, makeHabit());
        const skipped = skip(state, { ...AT, on: true });
        expect(skipped.log.h1?.[DAY]?.skipped).toBe(true);
        expect(
            skip(skipped, { ...AT, on: false }).log.h1?.[DAY],
        ).toBeUndefined();
    });
});

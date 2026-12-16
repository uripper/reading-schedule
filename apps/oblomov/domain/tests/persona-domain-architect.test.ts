/**
 * Persona: a domain-driven design architect. Each rule has one owner, and no change leaves a record pointing at
 * something that is gone.
 */
import { describe, expect, it } from "vite-plus/test";
import {
    type AppState,
    check,
    deleteHabit,
    initialState,
    linkBehavior,
    skip,
} from "../src/app-state.ts";
import { planOf } from "../src/plans.ts";
import { needsCheck } from "../src/stats.ts";
import type { Aspiration } from "../src/types.ts";
import { makeHabit } from "./fixtures.ts";

const TODAY = "2026-12-10";
const plan = (id: string, habitId?: string): Aspiration => ({
    id,
    text: id,
    behaviors: [
        { id: `${id}-b`, text: "Idea", impact: null, ease: null, habitId },
    ],
});
const withHabit = (extra: Partial<AppState> = {}): AppState => ({
    ...initialState,
    habits: [makeHabit({ startDate: TODAY })],
    ...extra,
});

describe("Domain architect: deleting a habit leaves nothing pointing at it", () => {
    it("removes it from chains", () => {
        const state = deleteHabit(
            withHabit({
                chains: [
                    {
                        id: "c",
                        name: "Morning",
                        steps: [{ id: "s", type: "habit", habitId: "h1" }],
                    },
                ],
            }),
            "h1",
        );
        expect(state.chains[0]?.steps).toEqual([]);
    });

    it("unlinks it from its plan", () => {
        const state = deleteHabit(
            withHabit({ aspirations: [plan("goal", "h1")] }),
            "h1",
        );
        expect(planOf("h1", state.aspirations)).toBeUndefined();
    });

    it("stops its running timer", () => {
        const state = deleteHabit(withHabit({ timers: { h1: 1 } }), "h1");
        expect(state.timers).toEqual({});
    });
});

describe("Domain architect: a habit belongs to one plan", () => {
    it("moves the habit when it is linked to a behavior in another plan", () => {
        const state = linkBehavior(
            withHabit({ aspirations: [plan("old", "h1"), plan("new")] }),
            { aspirationId: "new", behaviorId: "new-b", habitId: "h1" },
        );
        expect(planOf("h1", state.aspirations)?.id).toBe("new");
    });
});

describe("Domain architect: days before a habit started", () => {
    it("skipping one does not make the days in between missed", () => {
        const state = skip(withHabit(), {
            habitId: "h1",
            day: "2026-12-01",
            on: true,
        });
        const habit = state.habits[0] ?? makeHabit();
        expect(needsCheck(habit, state.log.h1 ?? {}, TODAY)).toBe(false);
    });

    it("clearing one that was never logged does not move the start", () => {
        const state = check(withHabit(), {
            habitId: "h1",
            day: "2026-12-01",
            level: null,
        });
        expect(state.habits[0]?.startDate).toBe(TODAY);
    });

    it("logging one moves the start back, so the day counts", () => {
        const state = check(withHabit(), {
            habitId: "h1",
            day: "2026-12-01",
            level: 0,
        });
        expect(state.habits[0]?.startDate).toBe("2026-12-01");
    });
});

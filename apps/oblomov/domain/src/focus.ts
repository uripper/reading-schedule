import type { Behavior } from "./types.ts";

/** 0 high+easy (golden), 1 high+hard, 2 low+easy, 3 low+hard, -1 not fully rated. */
export const quadrant = (b: Behavior) =>
    !b.impact || !b.ease
        ? -1
        : (b.impact === "high" ? 0 : 2) + (b.ease === "easy" ? 0 : 1);
export const isGolden = (b: Behavior) => quadrant(b) === 0;

export const REHEARSAL_GOAL = 7;

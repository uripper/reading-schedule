import { describe, expect, it } from "vite-plus/test";
import { byPlan, planOf, setPlan } from "../src/plans.ts";
import { dayProgress } from "../src/stats.ts";
import type { Aspiration } from "../src/types.ts";
import { makeHabit } from "./fixtures.ts";

const a = (id: string, habitIds: string[] = []): Aspiration => ({
    id,
    text: id,
    behaviors: habitIds.map((h) => ({
        id: `b${h}`,
        text: h,
        impact: "high",
        ease: "easy",
        habitId: h,
    })),
});

describe("plans", () => {
    it("finds a habit's plan", () => {
        expect(planOf("h2", [a("one", ["h1"]), a("two", ["h2"])])?.id).toBe(
            "two",
        );
        expect(planOf("h3", [a("one", ["h1"])])).toBeUndefined();
    });

    it("groups habits by plan, in plan order, then the rest", () => {
        const h1 = makeHabit({ id: "h1" });
        const h2 = makeHabit({ id: "h2" });
        const h3 = makeHabit({ id: "h3" });
        const groups = byPlan(
            [h1, h2, h3],
            [a("one", ["h2"]), a("two", ["h1"])],
        );
        expect(
            groups.map((g) => [g.plan?.id ?? null, g.habits.map((h) => h.id)]),
        ).toEqual([
            ["one", ["h2"]],
            ["two", ["h1"]],
            [null, ["h3"]],
        ]);
    });

    it("leaves out empty groups", () => {
        expect(
            byPlan([makeHabit({ id: "h1" })], [a("one")]).map((g) => g.plan),
        ).toEqual([null]);
    });

    it("links a habit to a plan as an unrated behavior", () => {
        const next = setPlan(
            [a("one")],
            makeHabit({ id: "h1", name: "Stretch" }),
            { planId: "one", newBehaviorId: "new" },
        );
        expect(next[0]?.behaviors).toEqual([
            {
                id: "new",
                text: "Stretch",
                impact: null,
                ease: null,
                habitId: "h1",
            },
        ]);
    });

    it("moving a habit unlinks it from its old plan but keeps the behavior", () => {
        const next = setPlan(
            [a("one", ["h1"]), a("two")],
            makeHabit({ id: "h1" }),
            { planId: "two", newBehaviorId: "new" },
        );
        expect(next[0]?.behaviors[0]?.habitId).toBeUndefined();
        expect(next[0]?.behaviors).toHaveLength(1);
        expect(planOf("h1", next)?.id).toBe("two");
    });

    it("keeps an existing link instead of adding a duplicate", () => {
        const before = [a("one", ["h1"])];
        expect(
            setPlan(before, makeHabit({ id: "h1" }), {
                planId: "one",
                newBehaviorId: "new",
            }),
        ).toEqual(before);
    });

    it("null removes the habit from every plan", () => {
        expect(
            planOf(
                "h1",
                setPlan([a("one", ["h1"])], makeHabit({ id: "h1" }), {
                    planId: null,
                    newBehaviorId: "new",
                }),
            ),
        ).toBeUndefined();
    });
});

describe("dayProgress", () => {
    it("counts due and done habits for a day", () => {
        const habits = [
            makeHabit({ id: "a" }),
            makeHabit({ id: "b" }),
            makeHabit({ id: "c", archived: true }),
        ];
        expect(
            dayProgress(
                habits,
                { a: { "2026-03-18": { value: 1 } } },
                "2026-03-18",
            ),
        ).toEqual({ done: 1, due: 2 });
    });
});

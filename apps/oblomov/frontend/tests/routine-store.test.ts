import { initialState } from "@oblomov/domain/app-state";
import { today } from "@oblomov/domain/dates";
import { fromEntries, stamp } from "@oblomov/domain/sync";
import { expect, it } from "vite-plus/test";
import {
    readRoutine,
    saveRoutine,
    type Routine,
} from "../src/routine-store.ts";
import { habit } from "./helpers/app.ts";

function pair() {
    const habits = [habit, { ...habit, id: "other", name: "Read" }];
    return { ...initialState, habits };
}
function linkPair(model: Routine) {
    model.plans.push({
        name: "Health",
        ideas: [{ text: "Floss", h: 0, impact: 1, fit: 1 }],
    });
    model.chains.push({
        name: "Morning",
        steps: [
            { i: 0, cue: "I brush my teeth" },
            { i: 1, from: 0 },
        ],
    });
}
it("keeps individual stretches, plans and anchor links across a sync and reorder", () => {
    const state = pair();
    const model: Routine = readRoutine(state);
    const first = model.habits[0];
    if (!first) {
        throw new Error("Missing first habit");
    }
    const day = Date.parse(today()) / 86400000;
    first.changed = new Set([day]);
    first.levels = ["Two teeth"];
    first.entries[day] = [
        { name: "Floss", stretch: "Two teeth" },
        { name: "Floss", stretch: null },
    ];
    linkPair(model);
    const next = saveRoutine(state, model);
    const synced = fromEntries(stamp({}, next, 1));
    const restored = readRoutine({
        ...next,
        ...synced,
        habits: synced.habits.toReversed(),
    });
    expect(restored.habits[1]?.entries[day]).toEqual(first.entries[day]);
    expect(restored.plans[0]?.ideas[0]).toMatchObject({
        h: 1,
        impact: 1,
        fit: 1,
    });
    expect(restored.chains[0]?.steps[1]).toMatchObject({ i: 0, from: 1 });
});
it("does not change prior chain history when a user links a new habit today", () => {
    const state = pair();
    const model = readRoutine(state);
    model.chains.push({
        name: "Morning",
        steps: [
            { i: 0, cue: "I brush my teeth" },
            { i: 1, from: 0 },
        ],
    });
    const restored = readRoutine(saveRoutine(state, model));
    expect(restored.chains[0]).toMatchObject({
        past: [{ steps: [], until: Date.parse(today()) / 86400000 }],
    });
});

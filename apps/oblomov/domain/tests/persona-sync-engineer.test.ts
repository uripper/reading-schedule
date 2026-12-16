/**
 * Persona: a distributed-systems engineer. Two devices merging the same records must end up with the same data,
 * whatever order they merge in.
 */
import { describe, expect, it } from "vite-plus/test";
import { fromEntries, merge, stamp, type SyncData } from "../src/sync.ts";
import { makeHabit } from "./fixtures.ts";

const empty: SyncData = {
    habits: [],
    log: {},
    chains: [],
    aspirations: [],
    doneSteps: {},
    timers: {},
};

describe("Sync engineer: merging", () => {
    it("is idempotent", () => {
        const a = stamp({}, { ...empty, habits: [makeHabit()] }, 1);
        expect(merge(a, a)).toEqual(a);
    });

    it("keeps a delete made after an edit", () => {
        const base = stamp({}, { ...empty, habits: [makeHabit()] }, 1);
        const edited = stamp(
            base,
            { ...empty, habits: [makeHabit({ name: "Run" })] },
            2,
        );
        const deleted = stamp(base, empty, 3);
        expect(fromEntries(merge(edited, deleted)).habits).toEqual([]);
    });

    it("converges when two devices change the same record in the same millisecond", () => {
        const phone = { "habit:h1": { t: 5, v: makeHabit({ name: "Run" }) } };
        const laptop = { "habit:h1": { t: 5, v: makeHabit({ name: "Walk" }) } };
        expect(merge(phone, laptop)).toEqual(merge(laptop, phone));
    });
});

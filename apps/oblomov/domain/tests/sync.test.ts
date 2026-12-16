import { describe, expect, it } from "vite-plus/test";
import {
    authParams,
    fromEntries,
    merge,
    stamp,
    type SyncData,
} from "../src/sync.ts";
import { makeHabit } from "./fixtures.ts";

const empty: SyncData = {
    habits: [],
    log: {},
    chains: [],
    aspirations: [],
    doneSteps: {},
    timers: {},
};

describe("stamp", () => {
    it("stamps new and changed entries with now, keeps unchanged stamps", () => {
        const a = stamp({}, { ...empty, habits: [makeHabit()] }, 100);
        expect(a["habit:h1"]?.t).toBe(100);
        const b = stamp(a, { ...empty, habits: [makeHabit()] }, 200);
        expect(b["habit:h1"]?.t).toBe(100);
        const c = stamp(
            b,
            { ...empty, habits: [makeHabit({ name: "Run" })] },
            300,
        );
        expect(c["habit:h1"]?.t).toBe(300);
    });

    it("leaves a dated tombstone for removed entries", () => {
        const a = stamp({}, { ...empty, habits: [makeHabit()] }, 100);
        const b = stamp(a, empty, 200);
        expect(b["habit:h1"]).toEqual({ t: 200, v: null });
        expect(stamp(b, empty, 300)["habit:h1"]?.t).toBe(200);
    });
});

describe("merge", () => {
    it("keeps the newer side of each entry", () => {
        const phone = stamp(
            {},
            { ...empty, log: { h1: { "2026-03-01": { value: 1 } } } },
            100,
        );
        const tablet = stamp(
            {},
            {
                ...empty,
                log: {
                    h1: {
                        "2026-03-01": { value: 3 },
                        "2026-03-02": { value: 2 },
                    },
                },
            },
            50,
        );
        const out = fromEntries(merge(phone, tablet));
        expect(out.log.h1).toEqual({
            "2026-03-01": { value: 1 },
            "2026-03-02": { value: 2 },
        });
    });

    it("a newer delete wins over an older edit", () => {
        const base = stamp({}, { ...empty, habits: [makeHabit()] }, 100);
        const phone = stamp(base, empty, 300);
        const tablet = stamp(
            base,
            { ...empty, habits: [makeHabit({ name: "Run" })] },
            200,
        );
        expect(fromEntries(merge(phone, tablet)).habits).toEqual([]);
    });
});

describe("fromEntries", () => {
    it("round-trips data and habit order", () => {
        const data: SyncData = {
            habits: [makeHabit({ id: "b" }), makeHabit({ id: "a" })],
            log: { a: { "2026-03-01": { value: 1, skipped: true } } },
            chains: [{ id: "c", name: "Morning", steps: [] }],
            aspirations: [{ id: "g", text: "Sleep", behaviors: [] }],
            doneSteps: { "2026-03-01": ["s1"] },
            timers: { a: 123 },
        };
        expect(fromEntries(stamp({}, data, 1))).toEqual(data);
    });

    it("puts habits missing from the order list at the end", () => {
        const one = stamp(
            {},
            { ...empty, habits: [makeHabit({ id: "a" })] },
            100,
        );
        const two = stamp(
            {},
            { ...empty, habits: [makeHabit({ id: "b" })] },
            50,
        );
        expect(fromEntries(merge(one, two)).habits.map((h) => h.id)).toEqual([
            "a",
            "b",
        ]);
    });
});

describe("authParams", () => {
    it("reads query and fragment params", () => {
        expect(
            authParams("habittrack://auth#access_token=a&refresh_token=b"),
        ).toEqual({ access_token: "a", refresh_token: "b" });
        expect(authParams("exp://1.2.3.4:8081/--/auth?code=x%3Dy")).toEqual({
            code: "x=y",
        });
        expect(authParams("habittrack://auth")).toEqual({});
    });
});

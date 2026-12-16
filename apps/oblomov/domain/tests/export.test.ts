import { describe, expect, it } from "vite-plus/test";
import { toCsv } from "../src/export.ts";
import { makeHabit } from "./fixtures.ts";

describe("toCsv", () => {
    it("has one row per logged day, sorted by date, with names quoted when needed", () => {
        const a = makeHabit({ id: "a", name: "Read, slowly" });
        const b = makeHabit({ id: "b", name: "Water", kind: "count" });
        const log = {
            a: { "2026-03-02": { value: 1, level: 1 } },
            b: {
                "2026-03-01": { value: 6 },
                "2026-03-02": { value: 0, skipped: true },
            },
        };
        expect(toCsv([a, b], log).split("\n")).toEqual([
            "date,habit,value,level,skipped",
            "2026-03-01,Water,6,,",
            '2026-03-02,"Read, slowly",1,1,',
            "2026-03-02,Water,0,,yes",
        ]);
    });
});

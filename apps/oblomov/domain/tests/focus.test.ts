import { describe, expect, it } from "vite-plus/test";
import { isGolden, quadrant } from "../src/focus.ts";

describe("focus map", () => {
    it("places behaviors in impact/ease quadrants", () => {
        expect(
            quadrant({ id: "1", text: "", impact: "high", ease: "easy" }),
        ).toBe(0);
        expect(
            quadrant({ id: "1", text: "", impact: "high", ease: "hard" }),
        ).toBe(1);
        expect(
            quadrant({ id: "1", text: "", impact: "low", ease: "easy" }),
        ).toBe(2);
        expect(
            quadrant({ id: "1", text: "", impact: "low", ease: "hard" }),
        ).toBe(3);
    });

    it("unrated behaviors are in no quadrant and never golden", () => {
        const b = { id: "1", text: "", impact: null, ease: null };
        expect(quadrant(b)).toBe(-1);
        expect(isGolden(b)).toBe(false);
        expect(quadrant({ ...b, impact: "high" as const })).toBe(-1);
    });

    it("golden behaviors are high impact and easy", () => {
        expect(
            isGolden({ id: "1", text: "", impact: "high", ease: "easy" }),
        ).toBe(true);
        expect(
            isGolden({ id: "1", text: "", impact: "low", ease: "easy" }),
        ).toBe(false);
    });
});

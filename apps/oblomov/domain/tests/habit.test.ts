import { describe, expect, it } from "vite-plus/test";
import { newHabit } from "../src/habit.ts";

describe("newHabit", () => {
    const DRAFT = {
        id: "h1",
        name: "Floss",
        tinyVersion: "Floss one tooth",
        anchor: "brush my teeth",
        startDate: "2026-12-10",
    };

    it("starts as a daily check habit whose only level is the tiny version", () => {
        const HABIT = newHabit(DRAFT);
        expect(HABIT.kind).toBe("check");
        expect(HABIT.schedule).toEqual({ type: "daily" });
        expect(HABIT.levels).toEqual([{ label: "Floss one tooth", target: 1 }]);
        expect(HABIT.anchor).toBe("brush my teeth");
        expect(HABIT.startDate).toBe("2026-12-10");
    });

    it("trims what was typed", () => {
        const HABIT = newHabit({
            ...DRAFT,
            name: "  Floss ",
            anchor: " brush ",
        });
        expect(HABIT.name).toBe("Floss");
        expect(HABIT.anchor).toBe("brush");
    });

    it("uses the name as the tiny version when none is given", () => {
        expect(newHabit({ ...DRAFT, tinyVersion: " " }).levels[0]?.label).toBe(
            "Floss",
        );
    });

    it("refuses a habit without a name", () => {
        expect(() => newHabit({ ...DRAFT, name: "  " })).toThrow(/name/u);
    });
});

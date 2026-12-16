import type { Habit } from "../src/types.ts";

export function makeHabit(overrides: Partial<Habit> = {}): Habit {
    return {
        id: "h1",
        name: "Floss",
        kind: "check",
        unit: "",
        levels: [{ label: "Floss one tooth", target: 1 }],
        schedule: { type: "daily" },
        anchor: "",
        pearl: false,
        celebration: "",
        reminder: null,
        color: "#FACC00",
        startDate: "2026-01-01",
        archived: false,
        rehearsals: 0,
        ...overrides,
    };
}

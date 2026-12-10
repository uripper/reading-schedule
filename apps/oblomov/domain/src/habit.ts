/** Making a new habit from what the user typed. */
import type { DateKey, Habit } from "./types.ts";

/** What the add form asks for: the habit, its tiny version, and its anchor ("After I …"). */
export interface HabitDraft {
    readonly id: string;
    readonly name: string;
    readonly tinyVersion: string;
    readonly anchor: string;
    readonly startDate: DateKey;
}

/** A daily check habit whose only level is the tiny version (the name, if none is given). */
export function newHabit(draft: HabitDraft): Habit {
    const NAME = draft.name.trim();
    if (NAME === "") {
        throw new Error("A habit needs a name.");
    }
    return {
        id: draft.id,
        name: NAME,
        kind: "check",
        unit: "",
        levels: [{ label: draft.tinyVersion.trim() || NAME, target: 1 }],
        schedule: { type: "daily" },
        anchor: draft.anchor.trim(),
        pearl: false,
        celebration: "",
        reminder: null,
        color: "",
        startDate: draft.startDate,
        archived: false,
        rehearsals: 0,
    };
}

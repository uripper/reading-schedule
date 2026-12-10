/** Local calendar day, `yyyy-MM-dd`. */
export type DateKey = string;

/**
 * check: done / not done
 * count: tap to add toward a target (glasses of water)
 * timer: minutes toward a target
 * limit: stay at or under a max (coffees)
 */
export type HabitKind = "check" | "count" | "timer" | "limit";

export type Schedule =
    | { type: "daily" }
    | { type: "weekdays"; days: number[] } // 0 = Sunday
    | { type: "interval"; every: number; from?: DateKey } // counted from `from`, or startDate
    | { type: "weekly"; times: number } // any days
    | { type: "dates"; days: number[] } // days of the month, 1–31; past the month's end means its last day
    | { type: "nth"; week: number; day: number } // monthly on a weekday: week 1–4, or -1 for the last
    | { type: "monthly"; times: number }; // any days

export type ScheduleOf<T extends Schedule["type"]> = Extract<
    Schedule,
    { type: T }
>;

/** levels[0] is the tiny version; later levels are stretches. `check`: ticked off instead of measured (count/timer habits only). */
export type Level = { label: string; target: number; check?: boolean };

export type Habit = {
    id: string;
    name: string;
    kind: HabitKind;
    unit: string;
    levels: Level[];
    schedule: Schedule;
    /** "After I …" — used when the habit is not in a chain. */
    anchor: string;
    /** Anchor is an annoyance (Tiny Habits "pearl"). */
    pearl: boolean;
    celebration: string;
    /** `HH:mm` or null. */
    reminder: string | null;
    color: string;
    startDate: DateKey;
    archived: boolean;
    rehearsals: number;
    /** Settings before past edits, oldest first. Each applies to days before `until`. */
    past?: (Settings & { until: DateKey })[];
};

/** The parts of a habit that decide whether a day counts. */
export type Settings = Pick<Habit, "kind" | "levels" | "schedule">;

/** skipped: a day off (sick, travel). It counts neither for nor against streaks and rates. */
export type Entry = { value: number; level?: number; skipped?: boolean };
export type HabitLog = Record<DateKey, Entry>;
export type Log = Record<string, HabitLog>;

/** One habit on one day: where a log change lands. */
export interface HabitDay {
    readonly habitId: string;
    readonly day: DateKey;
}

/** A day judged as of today: today is still in progress. */
export interface DayAsOf {
    readonly day: DateKey;
    readonly today: DateKey;
}

/** Chain steps ticked off, by day. */
export type DoneSteps = Record<DateKey, string[]>;

export type Step =
    | { id: string; type: "habit"; habitId: string }
    | { id: string; type: "note"; text: string };

export type Chain = { id: string; name: string; steps: Step[] };

/** impact/ease are null until the user rates the behavior. */
export type Behavior = {
    id: string;
    text: string;
    impact: "high" | "low" | null;
    ease: "easy" | "hard" | null;
    /** The habit made from this behavior, if any. */
    habitId?: string;
};
export type Aspiration = { id: string; text: string; behaviors: Behavior[] };

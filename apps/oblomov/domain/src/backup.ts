import type { Aspiration, Chain, DoneSteps, Habit, Log } from "./types.ts";

export type Backup = {
    habits: Habit[];
    log: Log;
    chains: Chain[];
    aspirations: Aspiration[];
    doneSteps: DoneSteps;
};

const APP = "habit-track";
/** The newest backup format this build reads (and the one it writes). */
const VERSION = 1;

const NOT_A_BACKUP = "Not a habit backup";

const isRecord = (value: unknown): value is Record<string, unknown> =>
    typeof value === "object" && value !== null && !Array.isArray(value);

/** Enough of a habit for every screen to read it: an id, a name, levels, and a repeat. */
const isHabit = (value: unknown): value is Habit =>
    isRecord(value) &&
    typeof value.id === "string" &&
    typeof value.name === "string" &&
    Array.isArray(value.levels) &&
    isRecord(value.schedule);

export const toBackup = ({
    habits,
    log,
    chains,
    aspirations,
    doneSteps,
}: Backup) =>
    JSON.stringify({
        app: APP,
        version: VERSION,
        habits,
        log,
        chains,
        aspirations,
        doneSteps,
    });

function parse(text: string): unknown {
    try {
        return JSON.parse(text);
    } catch (error) {
        throw new Error(NOT_A_BACKUP, { cause: error });
    }
}

/** Refuses a backup written by a newer app than this one. */
function checkVersion(version: unknown): void {
    if (typeof version === "number" && version > VERSION) {
        throw new Error(
            `This backup is from a newer version of Oblomov (format ${version}). Update the app to restore it.`,
        );
    }
}

/** Everything but the habits; a missing or malformed part restores as empty. */
function optionalParts(raw: Record<string, unknown>): Omit<Backup, "habits"> {
    return {
        log: isRecord(raw.log) ? (raw.log as Log) : {},
        chains: Array.isArray(raw.chains) ? (raw.chains as Chain[]) : [],
        aspirations: Array.isArray(raw.aspirations)
            ? (raw.aspirations as Aspiration[])
            : [],
        doneSteps: isRecord(raw.doneSteps) ? (raw.doneSteps as DoneSteps) : {},
    };
}

/** Reads a backup, refusing anything that isn't one or comes from a newer version of the app. */
export function fromBackup(text: string): Backup {
    const raw = parse(text);
    if (!isRecord(raw) || raw.app !== APP || !Array.isArray(raw.habits)) {
        throw new Error(NOT_A_BACKUP);
    }
    checkVersion(raw.version);
    if (!raw.habits.every(isHabit)) {
        throw new Error(
            `${NOT_A_BACKUP}: a habit is missing its id, name, levels, or repeat.`,
        );
    }
    return { habits: raw.habits, ...optionalParts(raw) };
}

import type { Aspiration, Chain, DoneSteps, Habit, Log } from "./types.ts";

export type Backup = {
    habits: Habit[];
    log: Log;
    chains: Chain[];
    aspirations: Aspiration[];
    doneSteps: DoneSteps;
};

const APP = "habit-track";

export const toBackup = ({
    habits,
    log,
    chains,
    aspirations,
    doneSteps,
}: Backup) =>
    JSON.stringify({
        app: APP,
        version: 1,
        habits,
        log,
        chains,
        aspirations,
        doneSteps,
    });

export function fromBackup(text: string): Backup {
    let raw: unknown;
    try {
        raw = JSON.parse(text);
    } catch {
        throw new Error("Not a habit backup");
    }
    const d = raw as Partial<Backup> & { app?: string };
    if (d.app !== APP || !Array.isArray(d.habits)) {
        throw new Error("Not a habit backup");
    }
    return {
        habits: d.habits,
        log: d.log ?? {},
        chains: d.chains ?? [],
        aspirations: d.aspirations ?? [],
        doneSteps: d.doneSteps ?? {},
    };
}

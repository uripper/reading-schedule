/** Oblomov's data on this device, saved in the domain's backup format. */
import { type Backup, fromBackup, toBackup } from "@oblomov/domain/backup";

const STORAGE_KEY = "oblomov";

const EMPTY: Backup = {
    habits: [],
    log: {},
    chains: [],
    aspirations: [],
    doneSteps: {},
};

/** The saved data, or nothing yet. Unreadable data fails loudly instead of being overwritten. */
export function loadState(storage: Storage): Backup {
    const TEXT = storage.getItem(STORAGE_KEY);
    if (TEXT === null) {
        return structuredClone(EMPTY);
    }
    try {
        return fromBackup(TEXT);
    } catch (error) {
        throw new Error(`Saved data under "${STORAGE_KEY}" can't be read.`, {
            cause: error,
        });
    }
}

export function saveState(storage: Storage, state: Backup): void {
    storage.setItem(STORAGE_KEY, toBackup(state));
}

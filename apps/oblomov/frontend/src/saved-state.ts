/** Oblomov's data on this device, saved in the domain's backup format plus running timers and folded groups. */
import { type AppState, initialState } from "@oblomov/domain/app-state";
import { fromBackup, toBackup } from "@oblomov/domain/backup";

const STORAGE_KEY = "oblomov";

type Extras = Pick<AppState, "timers" | "collapsed">;

const isRecord = (value: unknown): value is Record<string, unknown> =>
    typeof value === "object" && value !== null && !Array.isArray(value);

/** Timers and folded groups; anything unreadable among them is dropped rather than blocking the app. */
function extrasOf(text: string): Extras {
    const saved: unknown = JSON.parse(text);
    if (!isRecord(saved)) {
        return { timers: {}, collapsed: [] };
    }
    const timers = isRecord(saved.timers)
        ? Object.fromEntries(
              Object.entries(saved.timers).filter(
                  (entry): entry is [string, number] =>
                      typeof entry[1] === "number",
              ),
          )
        : {};
    const collapsed = Array.isArray(saved.collapsed)
        ? saved.collapsed.filter((id): id is string => typeof id === "string")
        : [];
    return { timers, collapsed };
}

/** The saved data, or nothing yet. Unreadable data fails loudly instead of being overwritten. */
export function loadState(storage: Storage): AppState {
    const TEXT = storage.getItem(STORAGE_KEY);
    if (TEXT === null) {
        return structuredClone(initialState);
    }
    try {
        return { ...fromBackup(TEXT), ...extrasOf(TEXT) };
    } catch (error) {
        throw new Error(`Saved data under "${STORAGE_KEY}" can't be read.`, {
            cause: error,
        });
    }
}

export function saveState(storage: Storage, state: AppState): void {
    const backup: unknown = JSON.parse(toBackup(state));
    storage.setItem(
        STORAGE_KEY,
        JSON.stringify({
            ...(isRecord(backup) ? backup : {}),
            timers: state.timers,
            collapsed: state.collapsed,
        }),
    );
}

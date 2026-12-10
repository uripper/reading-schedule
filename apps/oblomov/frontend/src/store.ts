import { initialState, type AppState } from "@oblomov/domain/app-state";
/** Persistent state and redraw subscriptions. */
import { fromBackup, toBackup } from "@oblomov/domain/backup";

export interface Store {
    current(): AppState;
    commit(change: (state: AppState) => AppState): void;
    subscribe(listener: () => void): void;
}

function load(storage: Storage): AppState {
    const raw = storage.getItem("oblomov");
    if (!raw) {
        return structuredClone(initialState);
    }
    const backup = fromBackup(raw);
    const extra: unknown = JSON.parse(raw);
    if (!extra || typeof extra !== "object") {
        throw new Error("Saved data is invalid.");
    }
    const saved = extra as { timers?: unknown; collapsed?: unknown };
    const timers =
        saved.timers && typeof saved.timers === "object"
            ? (saved.timers as Record<string, number>)
            : {};
    const collapsed = Array.isArray(saved.collapsed)
        ? saved.collapsed.filter((id): id is string => typeof id === "string")
        : [];
    return { ...backup, timers, collapsed };
}

export function createStore(storage: Storage): Store {
    let state = load(storage);
    const listeners = new Set<() => void>();
    return {
        current: () => state,
        subscribe(listener) {
            listeners.add(listener);
        },
        commit(change) {
            state = change(state);
            storage.setItem(
                "oblomov",
                JSON.stringify({
                    ...JSON.parse(toBackup(state)),
                    timers: state.timers,
                    collapsed: state.collapsed,
                }),
            );
            for (const listener of listeners) {
                listener();
            }
        },
    };
}

/** Persistent state and redraw subscriptions. */
import type { AppState } from "@oblomov/domain/app-state";
import { loadState, saveState } from "./saved-state.ts";

export interface Store {
    current(): AppState;
    commit(change: (state: AppState) => AppState): void;
    subscribe(listener: () => void): void;
}

export function createStore(storage: Storage): Store {
    let state = loadState(storage);
    const listeners = new Set<() => void>();
    return {
        current: () => state,
        subscribe(listener) {
            listeners.add(listener);
        },
        commit(change) {
            state = change(state);
            saveState(storage, state);
            for (const listener of listeners) {
                listener();
            }
        },
    };
}

/** Services supplied to every screen. */
import type { DateKey, Habit } from "@oblomov/domain/types";
import type { Store } from "./store.ts";

export interface Context {
    readonly store: Store;
    readonly day: DateKey;
    readonly newId: () => string;
    selectedBehaviorId: string | null;
    readonly groupCompletion: Map<string, boolean>;
    readonly peekGroups: Set<string>;
    selectBehavior(id: string | null): void;
    refresh(): void;
    go(path: string): void;
    confirm(message: string, action: () => void): void;
    announce(message: string): void;
    celebrate(habit: Habit): void;
}

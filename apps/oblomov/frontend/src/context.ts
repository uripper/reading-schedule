/** Services supplied to every screen. */
import type { DateKey, Habit } from "@oblomov/domain/types";
import type { AccountService } from "./services/account.ts";
import type { Store } from "./store.ts";

export interface Context {
    readonly store: Store;
    readonly account: AccountService;
    /** Today, kept current: it moves on at midnight while the app is open. */
    readonly day: DateKey;
    readonly newId: () => string;
    focusedHabit: string | null;
    tinyDay: DateKey | null;
    selectedBehaviorId: string | null;
    readonly groupCompletion: Map<string, boolean>;
    readonly peekGroups: Set<string>;
    selectBehavior(id: string | null): void;
    refresh(): void;
    go(path: string): void;
    /** While `hasChanges` says so, leaving this screen asks first. Cleared on every redraw. */
    guardLeaving(hasChanges: () => boolean): void;
    /** Asks before `action`; `actionLabel` names it on the button ("Delete"). */
    confirm(message: string, action: () => void, actionLabel?: string): void;
    announce(message: string): void;
    celebrate(habit: Habit): void;
}

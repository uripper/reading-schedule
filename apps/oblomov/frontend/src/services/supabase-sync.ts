/** Merge this device's records with the signed-in user's sync row. */
import {
    fromEntries,
    merge,
    stamp,
    type Entries,
    type SyncData,
} from "@oblomov/domain/sync";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Store } from "../store.ts";

/** The table the habit tracker has synced to since before Oblomov, so existing accounts keep their data. */
const TABLE = "habit_sync";
const baseKey = (userId: string) => `oblomov-sync-base:${userId}`;
interface SyncRow {
    entries: Entries;
    version: number;
}
export interface SyncInput {
    client: SupabaseClient;
    store: Store;
    storage: Storage;
    userId: string;
}

function current(store: Store): SyncData {
    const { habits, log, chains, aspirations, doneSteps, timers } =
        store.current();
    return { habits, log, chains, aspirations, doneSteps, timers };
}

function base(storage: Storage, userId: string): Entries {
    const raw = storage.getItem(baseKey(userId));
    return raw ? (JSON.parse(raw) as Entries) : {};
}

function same(a: Entries, b: Entries): boolean {
    return JSON.stringify(a) === JSON.stringify(b);
}

async function write(
    input: SyncInput,
    row: SyncRow | null,
    entries: Entries,
): Promise<boolean> {
    const query = input.client.from(TABLE);
    if (!row) {
        const { error } = await query.insert({
            user_id: input.userId,
            entries,
            version: 1,
        });
        if (error?.code === "23505") {
            return false;
        }
        if (error) {
            throw error;
        }
        return true;
    }
    const { data, error } = await query
        .update({
            entries,
            version: row.version + 1,
            updated_at: new Date().toISOString(),
        })
        .eq("user_id", input.userId)
        .eq("version", row.version)
        .select("user_id");
    if (error) {
        throw error;
    }
    return data.length > 0;
}

async function mergeRemote(
    input: SyncInput,
    local: Entries,
    attempts: number,
): Promise<Entries> {
    const { data, error } = await input.client
        .from(TABLE)
        .select("entries, version")
        .eq("user_id", input.userId)
        .maybeSingle();
    if (error) {
        throw error;
    }
    const row = data as SyncRow | null;
    const remote = row?.entries ?? {};
    const next = merge(local, remote);
    if (row && same(next, remote)) {
        return next;
    }
    if (await write(input, row, next)) {
        return next;
    }
    if (attempts <= 1) {
        throw new Error("Sync conflict. Try again.");
    }
    return mergeRemote(input, local, attempts - 1);
}

/** Returns true if this device changed during the request and needs another push. */
export async function syncOnce(input: SyncInput): Promise<boolean> {
    const local = stamp(
        base(input.storage, input.userId),
        current(input.store),
        Date.now(),
    );
    const merged = await mergeRemote(input, local, 3);
    const after = merge(merged, stamp(local, current(input.store), Date.now()));
    const data = fromEntries(after);
    if (JSON.stringify(data) !== JSON.stringify(current(input.store))) {
        input.store.commit((state) => ({ ...state, ...data }));
    }
    input.storage.setItem(baseKey(input.userId), JSON.stringify(merged));
    return !same(after, merged);
}

export function clearSyncBase(storage: Storage, userId: string): void {
    storage.removeItem(baseKey(userId));
}

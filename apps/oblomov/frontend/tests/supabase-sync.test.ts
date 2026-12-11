import type { Entries } from "@oblomov/domain/sync";
import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it } from "vite-plus/test";
import { syncOnce } from "../src/services/supabase-sync.ts";
import { createStore } from "../src/store.ts";
import { day, habit } from "./helpers/app.ts";

/** One user's sync row, kept in the table the habit tracker has always used. */
function fakeClient(row: { entries: Entries; version: number }) {
    const tables: string[] = [];
    const query = {
        select: () => query,
        eq: () => query,
        maybeSingle: () => Promise.resolve({ data: row, error: null }),
        update: (next: { entries: Entries; version: number }) => {
            Object.assign(row, next);
            return {
                eq: () => ({
                    eq: () => ({
                        select: () =>
                            Promise.resolve({
                                data: [{ user_id: "u1" }],
                                error: null,
                            }),
                    }),
                }),
            };
        },
    };
    const client = {
        from: (table: string) => {
            tables.push(table);
            return query;
        },
    } as unknown as SupabaseClient;
    return { client, tables, row };
}

describe("Sync", () => {
    it("syncs with the row the earlier habit tracker app wrote", async () => {
        const { client, tables, row } = fakeClient({
            version: 4,
            entries: {
                "habit:h1": { t: 1, v: habit },
                "order:habit": { t: 1, v: ["h1"] },
                [`log:h1:${day}`]: { t: 1, v: { value: 1 } },
            },
        });
        localStorage.clear();
        const store = createStore(localStorage);

        await syncOnce({ client, store, storage: localStorage, userId: "u1" });

        expect(new Set(tables)).toEqual(new Set(["habit_sync"]));
        expect(store.current().habits.map((h) => h.name)).toEqual(["Floss"]);
        expect(store.current().log.h1?.[day]).toEqual({ value: 1 });
        expect(row.version).toBe(5);
    });
});

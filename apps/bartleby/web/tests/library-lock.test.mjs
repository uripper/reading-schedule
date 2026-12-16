import assert from "node:assert/strict";
import test from "node:test";
import { IDBFactory } from "fake-indexeddb";

import { runLibraryCommand } from "../src/library-lock.ts";
import { flushWebStore, openWebStore } from "../src/web-store.ts";

const STATE_KEY = "state";

/** Stands in for `navigator.locks`: one holder per name, the rest wait in turn. */
function createLockManager() {
    const TAILS = new Map();
    const HELD = new Set();
    return {
        held: HELD,
        request(name, callback) {
            const PREVIOUS = TAILS.get(name) ?? Promise.resolve();
            const RUN = PREVIOUS.then(async () => {
                HELD.add(name);
                try {
                    return await callback({ mode: "exclusive", name });
                } finally {
                    HELD.delete(name);
                }
            });
            TAILS.set(
                name,
                RUN.catch(() => undefined),
            );
            return RUN;
        },
    };
}

/** A core that renames a workspace in whatever its tab's store holds. */
function renamingCore(store) {
    return (_command, argsJson) => {
        const { name, workspaceId } = JSON.parse(argsJson);
        const STATE = JSON.parse(store.get(STATE_KEY));
        STATE.workspaces[workspaceId] = name;
        store.put(STATE_KEY, JSON.stringify(STATE));
        return Promise.resolve("null");
    };
}

/** Lets the store read but makes every save fail as a full disk does. */
function failWrites(store) {
    const CONNECTION = store.database.connection;
    const READ = CONNECTION.transaction.bind(CONNECTION);
    CONNECTION.transaction = (names, mode) => {
        if (mode === "readwrite") {
            throw new DOMException(
                "The quota has been exceeded.",
                "QuotaExceededError",
            );
        }
        return READ(names, mode);
    };
}

async function seededFactory() {
    const FACTORY = new IDBFactory();
    const SEED = await openWebStore(FACTORY);
    SEED.put(
        STATE_KEY,
        JSON.stringify({ workspaces: { a: "Shelf A", b: "Shelf B" } }),
    );
    await flushWebStore(SEED);
    return FACTORY;
}

test("renames made in two open tabs both survive", async () => {
    const FACTORY = await seededFactory();
    const LOCKS = createLockManager();
    const TAB_A = await openWebStore(FACTORY);
    const TAB_B = await openWebStore(FACTORY);

    await runLibraryCommand(
        { invoke: renamingCore(TAB_A), locks: LOCKS, store: TAB_A },
        "workspace_rename",
        JSON.stringify({ name: "Fiction", workspaceId: "a" }),
    );
    await runLibraryCommand(
        { invoke: renamingCore(TAB_B), locks: LOCKS, store: TAB_B },
        "workspace_rename",
        JSON.stringify({ name: "Poetry", workspaceId: "b" }),
    );

    const FRESH = await openWebStore(FACTORY);
    assert.deepEqual(JSON.parse(FRESH.get(STATE_KEY)).workspaces, {
        a: "Fiction",
        b: "Poetry",
    });
});

test("planning runs without waiting for the library", async () => {
    const LOCKS = createLockManager();
    const STORE = await openWebStore(new IDBFactory());
    const HELD_DURING = [];
    const CORE = () => {
        HELD_DURING.push(LOCKS.held.size);
        return Promise.resolve("{}");
    };

    await runLibraryCommand(
        { invoke: CORE, locks: LOCKS, store: STORE },
        "plan_generate",
        "{}",
    );
    await runLibraryCommand(
        { invoke: CORE, locks: LOCKS, store: STORE },
        "state_load",
        "",
    );
    assert.deepEqual(HELD_DURING, [0, 1]);
});

test("a save that cannot reach storage reports why instead of throwing", async () => {
    const LOCKS = createLockManager();
    const STORE = await openWebStore(new IDBFactory());
    failWrites(STORE);
    const CORE = () => {
        STORE.put(STATE_KEY, "{}");
        return Promise.resolve('{"ok":true}');
    };

    const RESULT = JSON.parse(
        await runLibraryCommand(
            { invoke: CORE, locks: LOCKS, store: STORE },
            "state_save",
            "{}",
        ),
    );
    assert.equal(RESULT.ok, false);
    assert.match(RESULT.error, /QuotaExceededError/u);
});

test("other commands that cannot reach storage fail with the reason", async () => {
    const LOCKS = createLockManager();
    const STORE = await openWebStore(new IDBFactory());
    failWrites(STORE);
    const CORE = () => {
        STORE.put(STATE_KEY, "{}");
        return Promise.resolve("null");
    };

    await assert.rejects(
        runLibraryCommand(
            { invoke: CORE, locks: LOCKS, store: STORE },
            "workspace_rename",
            "{}",
        ),
        /QuotaExceededError/u,
    );
});

test("what a failed command saved before failing is still kept", async () => {
    const LOCKS = createLockManager();
    const FACTORY = new IDBFactory();
    const STORE = await openWebStore(FACTORY);
    const CORE = () => {
        STORE.put("session", '{"refresh_token":"rotated"}');
        return Promise.reject(new Error("FIRST_SYNC_CONFLICT"));
    };

    await assert.rejects(
        runLibraryCommand(
            { invoke: CORE, locks: LOCKS, store: STORE },
            "account_sync_now",
            "{}",
        ),
        /FIRST_SYNC_CONFLICT/u,
    );

    const FRESH = await openWebStore(FACTORY);
    assert.equal(FRESH.get("session"), '{"refresh_token":"rotated"}');
});

test("what a failed save saved before failing is still kept", async () => {
    const LOCKS = createLockManager();
    const FACTORY = new IDBFactory();
    const STORE = await openWebStore(FACTORY);
    const CORE = () => {
        STORE.put("session", '{"refresh_token":"rotated"}');
        return Promise.reject(new Error("core stopped"));
    };

    await assert.rejects(
        runLibraryCommand(
            { invoke: CORE, locks: LOCKS, store: STORE },
            "state_save",
            "{}",
        ),
        /core stopped/u,
    );

    const FRESH = await openWebStore(FACTORY);
    assert.equal(FRESH.get("session"), '{"refresh_token":"rotated"}');
});

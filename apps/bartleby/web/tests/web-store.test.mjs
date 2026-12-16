import assert from "node:assert/strict";
import test from "node:test";
import { IDBFactory } from "fake-indexeddb";

import {
    flushWebStore,
    openWebStore,
    reloadWebStore,
} from "../src/web-store.ts";

const STATE_KEY = "state";

/** A transaction that fails the way a full disk does. */
function quotaFailingTransaction() {
    const TRANSACTION = {
        error: null,
        objectStore: () => ({ delete: () => {}, put: () => {} }),
        onabort: null,
        oncomplete: null,
        onerror: null,
    };
    setTimeout(() => {
        TRANSACTION.error = new DOMException(
            "The quota has been exceeded.",
            "QuotaExceededError",
        );
        TRANSACTION.onabort?.();
    }, 0);
    return TRANSACTION;
}

test("a flushed value is there when the store opens again", async () => {
    const FACTORY = new IDBFactory();
    const STORE = await openWebStore(FACTORY);
    STORE.put(STATE_KEY, '{"books":[]}');
    await flushWebStore(STORE);

    const REOPENED = await openWebStore(FACTORY);
    assert.equal(REOPENED.get(STATE_KEY), '{"books":[]}');
});

test("the before-sync library survives a new worker store", async () => {
    const FACTORY = new IDBFactory();
    const STORE = await openWebStore(FACTORY);
    STORE.put("before_sync", '{"books":[{"title":"Dune"}]}');
    await flushWebStore(STORE);
    const REOPENED = await openWebStore(FACTORY);
    assert.equal(REOPENED.get("before_sync"), '{"books":[{"title":"Dune"}]}');
});

test("a removed value stays removed after a flush", async () => {
    const FACTORY = new IDBFactory();
    const STORE = await openWebStore(FACTORY);
    STORE.put("session", "token");
    await flushWebStore(STORE);
    STORE.remove("session");
    await flushWebStore(STORE);

    const REOPENED = await openWebStore(FACTORY);
    assert.equal(REOPENED.get("session"), undefined);
});

test("reloading picks up what another store saved", async () => {
    const FACTORY = new IDBFactory();
    const FIRST = await openWebStore(FACTORY);
    const SECOND = await openWebStore(FACTORY);
    SECOND.put(STATE_KEY, "saved elsewhere");
    await flushWebStore(SECOND);

    assert.equal(FIRST.get(STATE_KEY), undefined);
    await reloadWebStore(FIRST);
    assert.equal(FIRST.get(STATE_KEY), "saved elsewhere");
});

test("a full disk makes the flush reject with the reason", async () => {
    const STORE = await openWebStore(new IDBFactory());
    STORE.database.connection.transaction = quotaFailingTransaction;
    STORE.put(STATE_KEY, "too big");

    await assert.rejects(flushWebStore(STORE), /QuotaExceededError/u);
});

test("blocked storage keeps the page running and saves report why", async () => {
    const BLOCKED = {
        open() {
            const REQUEST = {
                error: new DOMException("Access denied.", "SecurityError"),
                onerror: null,
            };
            setTimeout(() => REQUEST.onerror?.(), 0);
            return REQUEST;
        },
    };
    const STORE = await openWebStore(BLOCKED);
    STORE.put(STATE_KEY, "unsaved");

    assert.equal(STORE.get(STATE_KEY), "unsaved");
    await reloadWebStore(STORE);
    await assert.rejects(flushWebStore(STORE), /SecurityError/u);
});

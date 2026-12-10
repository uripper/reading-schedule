/**
 * The browser's saved library: the four items the Rust core keeps (library, sync
 * base, session, sign-in attempt), held in memory for the core's synchronous reads
 * and written to IndexedDB in one transaction per command.
 *
 * Several tabs share one database, so a tab reloads before each library command and
 * flushes after it (see `library-lock.ts`). When IndexedDB cannot be opened, as in
 * some private windows, the store still works in memory and every flush rejects with
 * the reason, so saves report it and the page keeps running.
 */

const DATABASE_NAME = "bartleby";
const DATABASE_VERSION = 1;
const STORE_NAME = "library";
const SAVED_KEYS = [
    "state",
    "sync_base",
    "session",
    "auth_attempt",
    "before_sync",
] as const;

/** The connection, or why the browser refused one. */
export type LibraryDatabase =
    | { readonly connection: IDBDatabase; readonly kind: "open" }
    | { readonly kind: "unavailable"; readonly reason: string };

/** The page's copy of the saved items, in the shape the core's `bartlebyWebStore` reads. */
export interface WebStore {
    readonly database: LibraryDatabase;
    get(key: string): string | undefined;
    put(key: string, value: string): void;
    remove(key: string): void;
}

interface StoreContents {
    /** Writes not yet flushed; `null` removes the key. */
    readonly pending: Map<string, string | null>;
    readonly values: Map<string, string>;
}

const CONTENTS = new WeakMap<WebStore, StoreContents>();

function failureText(error: unknown): string {
    if (error instanceof DOMException) {
        return `${error.name}: ${error.message}`;
    }
    if (error instanceof Error) {
        return error.message;
    }
    return "the browser gave no reason";
}

function storageError(error: unknown): Error {
    return new Error(
        `Bartleby couldn't save in this browser (${failureText(error)}). Free up disk space or leave private browsing, then try again.`,
        { cause: error },
    );
}

function readError(error: unknown): Error {
    return new Error(
        `Bartleby couldn't read its saved library in this browser (${failureText(error)}). Reload the page to try again.`,
        { cause: error },
    );
}

function contentsOf(store: WebStore): StoreContents {
    const FOUND = CONTENTS.get(store);
    if (FOUND === undefined) {
        throw new Error("This store was not opened with openWebStore.");
    }
    return FOUND;
}

function openDatabase(factory: IDBFactory): Promise<IDBDatabase> {
    return new Promise((resolve, reject) => {
        const REQUEST = factory.open(DATABASE_NAME, DATABASE_VERSION);
        REQUEST.onupgradeneeded = () => {
            REQUEST.result.createObjectStore(STORE_NAME);
        };
        REQUEST.onsuccess = () => resolve(REQUEST.result);
        REQUEST.onerror = () => reject(REQUEST.error);
        REQUEST.onblocked = () =>
            reject(new Error("another tab is upgrading storage"));
    });
}

async function connect(factory: IDBFactory): Promise<LibraryDatabase> {
    try {
        return { connection: await openDatabase(factory), kind: "open" };
    } catch (error) {
        return { kind: "unavailable", reason: failureText(error) };
    }
}

function settle(transaction: IDBTransaction): Promise<void> {
    return new Promise((resolve, reject) => {
        transaction.oncomplete = () => resolve();
        transaction.onabort = () => reject(transaction.error);
        transaction.onerror = () => reject(transaction.error);
    });
}

function readValue(request: IDBRequest): string | undefined {
    const VALUE: unknown = request.result;
    return typeof VALUE === "string" ? VALUE : undefined;
}

async function readSaved(
    connection: IDBDatabase,
): Promise<Map<string, string>> {
    const TRANSACTION = connection.transaction(STORE_NAME, "readonly");
    const STORE = TRANSACTION.objectStore(STORE_NAME);
    const REQUESTS = SAVED_KEYS.map((key) => [key, STORE.get(key)] as const);
    await settle(TRANSACTION);
    const VALUES = new Map<string, string>();
    for (const [KEY, REQUEST] of REQUESTS) {
        const VALUE = readValue(REQUEST);
        if (VALUE !== undefined) {
            VALUES.set(KEY, VALUE);
        }
    }
    return VALUES;
}

function createStore(database: LibraryDatabase): WebStore {
    const CONTENTS_OF_STORE: StoreContents = {
        pending: new Map(),
        values: new Map(),
    };
    const STORE: WebStore = {
        database,
        get: (key) => CONTENTS_OF_STORE.values.get(key),
        put: (key, value) => {
            CONTENTS_OF_STORE.values.set(key, value);
            CONTENTS_OF_STORE.pending.set(key, value);
        },
        remove: (key) => {
            CONTENTS_OF_STORE.values.delete(key);
            CONTENTS_OF_STORE.pending.set(key, null);
        },
    };
    CONTENTS.set(STORE, CONTENTS_OF_STORE);
    return STORE;
}

/** Opens the `bartleby` database and loads the saved items into memory. */
export async function openWebStore(factory: IDBFactory): Promise<WebStore> {
    const STORE = createStore(await connect(factory));
    await reloadWebStore(STORE);
    return STORE;
}

/** Replaces the in-memory items with what is saved now, dropping unflushed writes. */
export async function reloadWebStore(store: WebStore): Promise<void> {
    if (store.database.kind === "unavailable") {
        return;
    }
    const CONTENTS_OF_STORE = contentsOf(store);
    let saved: Map<string, string>;
    try {
        saved = await readSaved(store.database.connection);
    } catch (error) {
        throw readError(error);
    }
    CONTENTS_OF_STORE.pending.clear();
    CONTENTS_OF_STORE.values.clear();
    for (const [KEY, VALUE] of saved) {
        CONTENTS_OF_STORE.values.set(KEY, VALUE);
    }
}

function writePending(
    connection: IDBDatabase,
    pending: ReadonlyMap<string, string | null>,
): Promise<void> {
    const TRANSACTION = connection.transaction(STORE_NAME, "readwrite");
    const STORE = TRANSACTION.objectStore(STORE_NAME);
    for (const [KEY, VALUE] of pending) {
        if (VALUE === null) {
            STORE.delete(KEY);
        } else {
            STORE.put(VALUE, KEY);
        }
    }
    return settle(TRANSACTION);
}

/** Writes every queued change in one transaction; rejects with the browser's reason. */
export async function flushWebStore(store: WebStore): Promise<void> {
    const CONTENTS_OF_STORE = contentsOf(store);
    if (CONTENTS_OF_STORE.pending.size === 0) {
        return;
    }
    const PENDING = new Map(CONTENTS_OF_STORE.pending);
    CONTENTS_OF_STORE.pending.clear();
    if (store.database.kind === "unavailable") {
        throw storageError(new Error(store.database.reason));
    }
    try {
        await writePending(store.database.connection, PENDING);
    } catch (error) {
        throw storageError(error);
    }
}

/** Hands the store to the Rust core, which reads `globalThis.bartlebyWebStore`. */
export function installWebStore(store: WebStore): void {
    Object.assign(globalThis, {
        bartlebyWebStore: {
            ...store,
            origin: () => globalThis.location.origin,
        },
    });
}

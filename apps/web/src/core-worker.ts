/**
 * Runs the shared Rust core off the page's main thread. The worker opens the saved
 * library, hands it to the core as `globalThis.bartlebyWebStore`, then answers each
 * command the page posts, holding the library lock where `library-lock.ts` says to.
 */
import initCore, { invoke } from "../../../packages/core/dist/bartleby_core.js";
import type { CoreRequest, CoreResponse } from "./core-protocol.ts";
import { errorText, parseCoreRequest } from "./core-protocol.ts";
import { runLibraryCommand } from "./library-lock.ts";
import type { WebStore } from "./web-store.ts";
import { installWebStore, openWebStore } from "./web-store.ts";

let ready: Promise<WebStore> | null = null;

/** The store must be in place before the core starts, since the core reads it. */
async function startCore(): Promise<WebStore> {
    const STORE = await openWebStore(globalThis.indexedDB);
    installWebStore(STORE);
    await initCore();
    return STORE;
}

/** Starts the core once; a failed start is retried by the next command. */
function coreReady(): Promise<WebStore> {
    ready ??= startCore().catch((error: unknown) => {
        ready = null;
        throw error;
    });
    return ready;
}

async function respond(request: CoreRequest): Promise<CoreResponse> {
    try {
        const STORE = await coreReady();
        const JSON_TEXT = await runLibraryCommand(
            { invoke, locks: globalThis.navigator.locks, store: STORE },
            request.command,
            request.argsJson,
        );
        return { id: request.id, json: JSON_TEXT, ok: true };
    } catch (error) {
        return { error: errorText(error), id: request.id, ok: false };
    }
}

/** An unreadable command has no number to answer, so it surfaces as a worker error. */
function handleMessage(event: MessageEvent<unknown>): void {
    const REQUEST = parseCoreRequest(event.data);
    respond(REQUEST)
        .then((response) => {
            globalThis.postMessage(response);
        })
        .catch((error: unknown) => {
            throw new Error("The core worker could not send its answer.", {
                cause: error,
            });
        });
}

globalThis.addEventListener("message", handleMessage);

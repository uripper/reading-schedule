/**
 * Sends host commands to the core worker and matches each answer to its command. If
 * the worker stops, every waiting command fails with a message to reload the page.
 */
import type { HostCommand } from "@reading-schedule/contracts";
import type { AppHost } from "../../../packages/frontend/src/host/host.ts";
import type { CoreResponse } from "./core-protocol.ts";
import { parseCoreResponse } from "./core-protocol.ts";

const FIRST_REQUEST_ID = 1;
const REQUEST_ID_STEP = 1;
const WORKER_STOPPED_MESSAGE =
    "Bartleby stopped working in this tab. Reload the page to continue.";

interface PendingCommand {
    readonly reject: (error: Error) => void;
    readonly resolve: (json: string) => void;
}

/** The command's result; its shape is the command's contract, as on desktop. */
function parseResult<T>(json: string): T {
    const RESULT: T = JSON.parse(json);
    return RESULT;
}

function settle(pending: PendingCommand, response: CoreResponse): void {
    if (response.ok) {
        pending.resolve(response.json);
        return;
    }
    pending.reject(new Error(response.error));
}

function failAll(pending: Map<number, PendingCommand>, cause: unknown): void {
    for (const COMMAND of pending.values()) {
        COMMAND.reject(new Error(WORKER_STOPPED_MESSAGE, { cause }));
    }
    pending.clear();
}

function answer(pending: Map<number, PendingCommand>, data: unknown): void {
    try {
        const RESPONSE = parseCoreResponse(data);
        const COMMAND = pending.get(RESPONSE.id);
        pending.delete(RESPONSE.id);
        if (COMMAND !== undefined) {
            settle(COMMAND, RESPONSE);
        }
    } catch (error) {
        failAll(pending, error);
    }
}

function listen(worker: Worker, pending: Map<number, PendingCommand>): void {
    worker.addEventListener("message", (event: MessageEvent<unknown>) => {
        answer(pending, event.data);
    });
    worker.addEventListener("error", (event) => {
        event.preventDefault();
        failAll(pending, event.error);
    });
    worker.addEventListener("messageerror", (event) => {
        failAll(pending, event.data);
    });
}

/** The host's `invoke`, answered by the core running in `worker`. */
export function createCoreInvoke(worker: Worker): AppHost["invoke"] {
    const PENDING = new Map<number, PendingCommand>();
    let nextId = FIRST_REQUEST_ID;
    listen(worker, PENDING);
    return async <T>(
        command: HostCommand,
        args?: Record<string, unknown>,
    ): Promise<T> => {
        const ID = nextId;
        nextId += REQUEST_ID_STEP;
        const ARGS_JSON = args === undefined ? "" : JSON.stringify(args);
        const JSON_TEXT = await new Promise<string>((resolve, reject) => {
            PENDING.set(ID, { reject, resolve });
            worker.postMessage({ argsJson: ARGS_JSON, command, id: ID });
        });
        return parseResult<T>(JSON_TEXT);
    };
}

/**
 * Messages between the page and the core worker. The page numbers each command; the
 * worker answers with the same number and either the command's JSON or its error.
 */

export interface CoreRequest {
    readonly argsJson: string;
    readonly command: string;
    readonly id: number;
}

export type CoreResponse =
    | { readonly id: number; readonly json: string; readonly ok: true }
    | { readonly error: string; readonly id: number; readonly ok: false };

function isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === "object" && value !== null;
}

/** Reads a command the page posted, rejecting anything else. */
export function parseCoreRequest(value: unknown): CoreRequest {
    if (
        isRecord(value) &&
        typeof value.id === "number" &&
        typeof value.command === "string" &&
        typeof value.argsJson === "string"
    ) {
        return {
            argsJson: value.argsJson,
            command: value.command,
            id: value.id,
        };
    }
    throw new Error("The core worker received an unreadable command.");
}

/** Reads the worker's answer, rejecting anything else. */
export function parseCoreResponse(value: unknown): CoreResponse {
    if (!isRecord(value) || typeof value.id !== "number") {
        throw new Error("The core worker sent an unreadable answer.");
    }
    if (value.ok === true && typeof value.json === "string") {
        return { id: value.id, json: value.json, ok: true };
    }
    if (value.ok === false && typeof value.error === "string") {
        return { error: value.error, id: value.id, ok: false };
    }
    throw new Error("The core worker sent an unreadable answer.");
}

/** The text of a failure, whether thrown by script or rejected by the core. */
export function errorText(error: unknown): string {
    if (error instanceof Error) {
        return error.message;
    }
    if (typeof error === "string") {
        return error;
    }
    return "Bartleby hit an unexpected problem. Reload the page to try again.";
}

/**
 * Keeps edits from several open tabs: every command that reads or changes the saved
 * library holds the `bartleby-library` lock, starts from what is saved now, and saves
 * before letting the next tab in. Planning, book search, and covers never touch the
 * library, so they run without waiting.
 */
import type { HostCommand } from "@reading-schedule/contracts";
import { HOST_COMMANDS } from "@reading-schedule/contracts";
import { errorText } from "./core-protocol.ts";
import type { WebStore } from "./web-store.ts";
import { flushWebStore, reloadWebStore } from "./web-store.ts";

const LIBRARY_LOCK_NAME = "bartleby-library";

const LIBRARY_FREE_COMMANDS: ReadonlySet<string> = new Set<HostCommand>([
    HOST_COMMANDS.booksSearch,
    HOST_COMMANDS.coverDownload,
    HOST_COMMANDS.coverImport,
    HOST_COMMANDS.planGenerate,
    HOST_COMMANDS.settingsDefaults,
]);

/** Runs one core command: its name and JSON arguments in, its JSON result out. */
export type CoreCommandRunner = (
    command: string,
    argsJson: string,
) => Promise<string>;

/** What one tab's worker runs library commands with. */
export interface LibraryLockContext {
    readonly invoke: CoreCommandRunner;
    readonly locks: Pick<LockManager, "request">;
    readonly store: WebStore;
}

/**
 * Runs the core, and when the command fails, still saves what it wrote first: a sync
 * that stops part way has already traded in the sign-in session for a new one, and the
 * desktop keeps such writes at once. When that save fails too, the command's own error
 * is the one reported; the next save reports the storage problem.
 */
async function invokeKeepingWrites(
    context: LibraryLockContext,
    command: string,
    argsJson: string,
): Promise<string> {
    try {
        return await context.invoke(command, argsJson);
    } catch (commandError) {
        await flushWebStore(context.store).catch(() => {
            throw commandError;
        });
        throw commandError;
    }
}

async function runAndSave(
    context: LibraryLockContext,
    command: string,
    argsJson: string,
): Promise<string> {
    await reloadWebStore(context.store);
    const OUTPUT = await invokeKeepingWrites(context, command, argsJson);
    await flushWebStore(context.store);
    return OUTPUT;
}

function saveFailure(error: unknown): string {
    return JSON.stringify({ error: errorText(error), ok: false });
}

/**
 * A library save that cannot reach storage is a `PlannerSaveResult` with the reason,
 * which the frontend shows, rather than a thrown error.
 */
async function saveState(
    context: LibraryLockContext,
    argsJson: string,
): Promise<string> {
    try {
        await reloadWebStore(context.store);
    } catch (error) {
        return saveFailure(error);
    }
    const OUTPUT = await invokeKeepingWrites(
        context,
        HOST_COMMANDS.stateSave,
        argsJson,
    );
    try {
        await flushWebStore(context.store);
    } catch (error) {
        return saveFailure(error);
    }
    return OUTPUT;
}

/** Runs `command`, holding the library lock when it reads or changes saved data. */
export async function runLibraryCommand(
    context: LibraryLockContext,
    command: string,
    argsJson: string,
): Promise<string> {
    if (LIBRARY_FREE_COMMANDS.has(command)) {
        return await context.invoke(command, argsJson);
    }
    return await context.locks.request(LIBRARY_LOCK_NAME, async () => {
        if (command === HOST_COMMANDS.stateSave) {
            return await saveState(context, argsJson);
        }
        return await runAndSave(context, command, argsJson);
    });
}

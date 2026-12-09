/** Shows changes from another device without restarting the app. */
import type { WorkspaceRuntime } from "../../types/types.ts";
import { openSyncedWorkspace } from "./workspace-switch.ts";

const OPEN_DIALOG_SELECTOR = "dialog[open]";

type SaveSyncedChanges = () => Promise<void>;

let openSynced: ((save: SaveSyncedChanges) => Promise<boolean>) | null = null;

/** An open dialog may hold unsaved edits, so synced changes wait for it. */
async function dialogsClosed(): Promise<void> {
    const DIALOG = globalThis.document.querySelector(OPEN_DIALOG_SELECTOR);
    if (DIALOG === null) {
        return;
    }
    await new Promise((resolve) => {
        DIALOG.addEventListener("close", resolve, { once: true });
    });
    await dialogsClosed();
}

/**
 * Enables in-place sync updates once workspaces are available.
 * @param runtime - Workspace runtime used to reread the library.
 */
export function bindSyncedLibrary(
    runtime: Pick<WorkspaceRuntime, "deps">,
): void {
    openSynced = async (save) => await openSyncedWorkspace(runtime.deps, save);
}

/**
 * Saves changes from another device and puts them on screen.
 * @param save - Writes the downloaded changes to this device.
 * @returns False when local edits could not be saved first, so nothing changed.
 */
export async function applySyncedLibrary(
    save: SaveSyncedChanges,
): Promise<boolean> {
    if (openSynced === null) {
        return false;
    }
    await dialogsClosed();
    return await openSynced(save);
}

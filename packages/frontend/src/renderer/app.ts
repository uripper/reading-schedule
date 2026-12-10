import { logDebug, setLogLevel } from "../types/logger.ts";
import { finishAppStartLoading } from "./app/app-loading.ts";
import { createAppBootstrapContext } from "./app/bootstrap-runtime.ts";
import { initApp } from "./app/init/init-app.ts";
import { bindTutorial } from "./tutorial/tutorial-dialog.ts";

export { applySyncedLibrary } from "./workspaces/index.ts";

setLogLevel("debug");
logDebug("Renderer runtime log level initialized.", {
    level: "debug",
});

const CONTEXT = createAppBootstrapContext();
const TUTORIAL = bindTutorial();

try {
    await initApp(CONTEXT);
} finally {
    finishAppStartLoading();
}
TUTORIAL.startIfNew();

/**
 * Flushes the latest renderer state before the desktop host restarts the app.
 * @returns True when the final durable save succeeds.
 */
export async function flushPendingState(): Promise<boolean> {
    return await CONTEXT.flushPendingState();
}

/** Saves queued edits before a cloud sync reads the native snapshot. */
export async function flushPendingChanges(): Promise<boolean> {
    return await CONTEXT.flushPendingChanges();
}

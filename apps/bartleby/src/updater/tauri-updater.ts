/**
 * Adapts official Tauri update/process plugins to Bartleby's update controller.
 */

import type { AppUpdateScheduler } from "@reading-schedule/contracts";
import { relaunch } from "@tauri-apps/plugin-process";
import { check } from "@tauri-apps/plugin-updater";
import { logError } from "../../../../packages/frontend/src/types/logger.ts";
import { createAppUpdateController } from "./update-controller.ts";
import { createAppUpdateDialog } from "./update-dialog.ts";
import { startAppUpdateScheduler } from "./update-scheduler.ts";

const UPDATE_REQUEST_TIMEOUT_MS = 15_000;
/** Dependencies supplied by the fully initialized frontend runtime. */
interface TauriUpdaterOptions {
    flushPendingState(this: void): Promise<boolean>;
}

/** Routes updater failures to the shared application logger. */
function reportUpdateError(message: string, error: unknown): void {
    logError(message, error);
}

/**
 * Starts background update discovery for packaged desktop builds.
 * @param options - Persistence hook used before installation and restart.
 * @returns Active scheduler, or null during local development.
 */
export function startTauriUpdater(
    options: TauriUpdaterOptions,
): AppUpdateScheduler | null {
    if (import.meta.env.DEV) {
        return null;
    }
    const CONTROLLER = createAppUpdateController({
        checkForUpdate: async () =>
            await check({ timeout: UPDATE_REQUEST_TIMEOUT_MS }),
        dialog: createAppUpdateDialog(),
        finishInstall: {
            kind: "relaunch",
            relaunchApp: async (): Promise<void> => {
                await relaunch();
            },
        },
        flushPendingState: options.flushPendingState,
        reportError: reportUpdateError,
    });
    return startAppUpdateScheduler({
        controller: CONTROLLER,
        document,
        now: (): number => Date.now(),
        reportError: reportUpdateError,
    });
}

/**
 * Checks for a newer release on Android, where Tauri has no updater, and
 * offers its APK through the same dialog the desktop app uses.
 */

import type { AppUpdateScheduler } from "@reading-schedule/contracts";
import { HOST_COMMANDS } from "@reading-schedule/contracts";
import { invoke } from "@tauri-apps/api/core";
import { openUrl } from "@tauri-apps/plugin-opener";
import { logError } from "../../../../packages/frontend/src/types/logger.ts";
import { androidUpdateCheck } from "./android-update-check.ts";
import type { AndroidRelease } from "./android-update-check.ts";
import { createAppUpdateController } from "./update-controller.ts";
import { createAppUpdateDialog } from "./update-dialog.ts";
import { startAppUpdateScheduler } from "./update-scheduler.ts";

/** Dependencies supplied by the fully initialized frontend runtime. */
export interface AndroidUpdaterOptions {
    flushPendingState(this: void): Promise<boolean>;
}

function reportUpdateError(message: string, error: unknown): void {
    logError(message, error);
}

/**
 * Starts background update discovery for packaged Android builds.
 * @param options - Persistence hook used before the download opens.
 * @returns Active scheduler, or null during local development.
 */
export function startAndroidUpdater(
    options: AndroidUpdaterOptions,
): AppUpdateScheduler | null {
    if (import.meta.env.DEV) {
        return null;
    }
    const CONTROLLER = createAppUpdateController({
        checkForUpdate: androidUpdateCheck({
            findNewerRelease: async () =>
                await invoke<AndroidRelease | null>(
                    HOST_COMMANDS.appUpdateCheck,
                ),
            openUrl,
        }),
        dialog: createAppUpdateDialog(),
        finishInstall: { kind: "systemInstaller" },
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

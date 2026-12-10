/**
 * Boots the Tauri desktop shell, shared frontend, maintenance, and updater.
 */

import "../../../packages/frontend/styles.css";
import "./styles/update-dialog.css";
import { startAccountSync } from "../../../packages/frontend/src/account/account-sync.ts";
import { installPlannerApi } from "../../../packages/frontend/src/host/planner-api.ts";
import { closeTopDialog } from "../../../packages/frontend/src/renderer/accessibility/close-top-dialog.ts";
import {
    logError,
    logInfo,
} from "../../../packages/frontend/src/types/logger.ts";
import { IS_ANDROID, IS_MOBILE } from "./runtime/native-platform.ts";
import { createTauriHost, runStateMaintenance } from "./runtime/tauri-host.ts";
import { startAndroidUpdater } from "./updater/android-updater.ts";
import { startTauriUpdater } from "./updater/tauri-updater.ts";

/** Reports completed background state maintenance when data changed. */
function reportStateMaintenanceResult(
    result: Awaited<ReturnType<typeof runStateMaintenance>>,
): void {
    if (!result.changed) {
        return;
    }
    logInfo("Cleaned saved state in the background.", {
        coversDeleted: result.coversDeleted,
        sqliteJournalRowsDeleted: result.sqliteJournalRowsDeleted,
        stateRepaired: result.stateRepaired,
    });
}

/** Reports a recoverable background state-maintenance failure. */
function reportStateMaintenanceError(error: unknown): void {
    logError("Skipped background state maintenance.", error);
}

/** Starts non-blocking state maintenance after the frontend is ready. */
function startStateMaintenance(): void {
    const STATE_MAINTENANCE = runStateMaintenance();
    STATE_MAINTENANCE.then(reportStateMaintenanceResult).catch(
        reportStateMaintenanceError,
    );
}

/** Lets MainActivity.kt offer the back button to the app before leaving it. */
function installBackButton(): void {
    Object.assign(globalThis, { bartlebyHandleBack: () => closeTopDialog() });
}

/** Installs native adapters and starts the shared frontend runtime. */
async function bootstrapApp(): Promise<void> {
    const HOST = createTauriHost();
    installPlannerApi(HOST);
    const FRONTEND =
        await import("../../../packages/frontend/src/renderer/app.ts");
    try {
        await startAccountSync(HOST, FRONTEND);
    } catch (error) {
        logError("Account sync is unavailable.", error);
        const status = document.getElementById("accountStatus");
        if (status !== null) {
            status.textContent =
                "Bartleby couldn't start account sync. Restart the app and try again.";
        }
    }
    if (IS_ANDROID) {
        startAndroidUpdater({
            flushPendingState: FRONTEND.flushPendingState,
        });
    }
    if (IS_MOBILE) {
        installBackButton();
    } else {
        startTauriUpdater({
            flushPendingState: FRONTEND.flushPendingState,
        });
    }
    startStateMaintenance();
}

await bootstrapApp();

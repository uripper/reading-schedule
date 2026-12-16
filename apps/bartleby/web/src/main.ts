/**
 * Boots Bartleby in the browser: the Rust core runs in a worker, the shared frontend
 * renders the page, and account sync starts once the library has loaded.
 */

import "../../frontend/styles.css";
import { startAccountSync } from "../../frontend/src/account/account-sync.ts";
import { installPlannerApi } from "../../frontend/src/host/planner-api.ts";
import { logError } from "../../frontend/src/types/logger.ts";
import { createCoreInvoke } from "./core-client.ts";
import { createWebHost } from "./web-host.ts";

/** Installs the browser adapters and starts the shared frontend runtime. */
async function bootstrapApp(): Promise<void> {
    const CORE_WORKER = new Worker(
        new URL("./core-worker.ts", import.meta.url),
        { type: "module" },
    );
    const HOST = createWebHost(createCoreInvoke(CORE_WORKER));
    installPlannerApi(HOST);
    const FRONTEND = await import("../../frontend/src/renderer/app.ts");
    try {
        await startAccountSync(HOST, FRONTEND);
    } catch (error) {
        logError("Account sync is unavailable.", error);
        const status = document.getElementById("accountStatus");
        if (status !== null) {
            status.textContent =
                "Bartleby couldn't start account sync. Reload the page and try again.";
        }
    }
}

await bootstrapApp();

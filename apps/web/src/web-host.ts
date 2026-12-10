/**
 * The browser AppHost: commands run in the core worker, covers are already URLs the
 * page can show, and the sign-in link is the address the page was opened at.
 *
 * Backups need nothing here: without `native.saveAppData`, the shared frontend saves
 * the exported archive itself through the browser.
 */
import type { AppHost } from "../../../packages/frontend/src/host/host.ts";

const SIGN_IN_CALLBACK_PATH = "/auth/callback";
const HOME_PATH = "/";

/**
 * A sign-in callback only ever arrives as the page's own address, so it is reported
 * as a startup link, and the address bar goes back to the app so a reload does not
 * finish the same sign-in twice.
 */
function onSignInLink(
    listener: (url: string, atStartup?: boolean) => void,
): Promise<void> {
    if (globalThis.location.pathname === SIGN_IN_CALLBACK_PATH) {
        listener(globalThis.location.href, true);
        globalThis.history.replaceState(null, "", HOME_PATH);
    }
    return Promise.resolve();
}

function openUrl(url: string): Promise<void> {
    globalThis.location.assign(url);
    return Promise.resolve();
}

export function createWebHost(invoke: AppHost["invoke"]): AppHost {
    return {
        invoke,
        nativeZoom: false,
        onSignInLink,
        openUrl,
        resolveCoverSrc: (src) => src ?? "",
    };
}

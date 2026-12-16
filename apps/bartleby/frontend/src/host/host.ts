/**
 * The seam between the shared frontend and whatever runs it. The desktop host
 * answers commands through Tauri; the web host answers them in the browser.
 */
import type { HostCommand, PlannerApi } from "@reading-schedule/contracts";

export interface AppHost {
    invoke<T>(command: HostCommand, args?: Record<string, unknown>): Promise<T>;
    resolveCoverSrc(src: string | undefined): string;
    openUrl(url: string): Promise<void>;
    /**
     * Calls back for every sign-in link delivered to this host, including one present
     * at startup. `atStartup` is true for a link the host already held when it started,
     * which a page reload reports again.
     */
    onSignInLink(
        listener: (url: string, atStartup?: boolean) => void,
    ): Promise<void>;
    /** Desktop-only extras; absent on web. */
    native?: Pick<
        PlannerApi,
        | "pickKoboDatabase"
        | "readKoboProgress"
        | "saveAppData"
        | "zoomIn"
        | "zoomOut"
        | "zoomReset"
    >;
    /** False when the host leaves zoom shortcuts to the browser itself. */
    nativeZoom: boolean;
}

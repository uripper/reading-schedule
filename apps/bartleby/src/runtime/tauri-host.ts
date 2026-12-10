/**
 * The desktop and phone AppHost: commands go through Tauri, covers resolve to asset
 * URLs, and sign-in links arrive through the deep-link plugin.
 */
import type { HostCommand } from "@reading-schedule/contracts";
import { HOST_COMMANDS } from "@reading-schedule/contracts";
import { convertFileSrc, invoke, isTauri } from "@tauri-apps/api/core";
import { getCurrent, onOpenUrl } from "@tauri-apps/plugin-deep-link";
import { openUrl } from "@tauri-apps/plugin-opener";
import type { AppHost } from "../../../../packages/frontend/src/host/host.ts";
import { IS_MOBILE } from "./native-platform.ts";
import { pickKoboDatabase, readKoboProgress } from "./tauri-kobo-api.ts";

const FILE_PROTOCOL = "file:";
const LOCAL_WINDOWS_PATH_PATTERN = /^[a-zA-Z]:[\\/]/;
const RESOLVED_SOURCE_PREFIXES = [
    "asset:",
    "blob:",
    "data:",
    "http://",
    "https://",
    "tauri:",
];

function filePathFromUrl(src: string): string {
    try {
        const URL_VALUE = new URL(src);
        if (URL_VALUE.protocol !== FILE_PROTOCOL) {
            return "";
        }

        const NORMALIZED_PATH = decodeURIComponent(URL_VALUE.pathname);
        if (URL_VALUE.host.length > 0) {
            return `//${URL_VALUE.host}${NORMALIZED_PATH}`;
        }
        if (
            NORMALIZED_PATH.startsWith("/") &&
            LOCAL_WINDOWS_PATH_PATTERN.test(NORMALIZED_PATH.slice(1))
        ) {
            return NORMALIZED_PATH.slice(1);
        }
        return NORMALIZED_PATH;
    } catch {
        return "";
    }
}

function isFileSystemPath(value: string): boolean {
    if (value.startsWith("/")) {
        return true;
    }
    if (value.startsWith("\\\\")) {
        return true;
    }
    return LOCAL_WINDOWS_PATH_PATTERN.test(value);
}

function isAlreadyResolvedSource(value: string): boolean {
    for (const PREFIX of RESOLVED_SOURCE_PREFIXES) {
        if (value.startsWith(PREFIX)) {
            return true;
        }
    }
    return false;
}

function tauriConvertiblePath(src: string): string {
    const FILE_PATH_FROM_URL = filePathFromUrl(src);
    if (FILE_PATH_FROM_URL.length > 0) {
        return FILE_PATH_FROM_URL;
    }
    if (isFileSystemPath(src)) {
        return src;
    }
    return "";
}

function resolveTauriCoverSrc(src: string | undefined): string {
    const NORMALIZED_SRC = String(src ?? "").trim();
    if (NORMALIZED_SRC.length === 0 || !isTauri()) {
        return NORMALIZED_SRC;
    }
    if (isAlreadyResolvedSource(NORMALIZED_SRC)) {
        return NORMALIZED_SRC;
    }

    const CONVERTIBLE_PATH = tauriConvertiblePath(NORMALIZED_SRC);
    if (CONVERTIBLE_PATH.length > 0) {
        return convertFileSrc(CONVERTIBLE_PATH);
    }
    return NORMALIZED_SRC;
}

export interface StateMaintenanceResult {
    changed: boolean;
    coversDeleted: number;
    sqliteJournalRowsDeleted: number;
    stateRepaired: boolean;
}

async function invokeCommand<T>(
    command: HostCommand,
    args?: Record<string, unknown>,
): Promise<T> {
    return await invoke<T>(command, args);
}

export async function runStateMaintenance(): Promise<StateMaintenanceResult> {
    return await invokeCommand<StateMaintenanceResult>(
        HOST_COMMANDS.stateRunMaintenance,
    );
}

/** Phone web views cannot download files, so Rust opens the save screen. */
async function saveAppData(): Promise<boolean> {
    return await invokeCommand<boolean>(HOST_COMMANDS.appDataSave);
}

const ZOOM_API = {
    async zoomIn(): Promise<number> {
        return await invokeCommand<number>(HOST_COMMANDS.windowZoomIn);
    },
    async zoomOut(): Promise<number> {
        return await invokeCommand<number>(HOST_COMMANDS.windowZoomOut);
    },
    async zoomReset(): Promise<number> {
        return await invokeCommand<number>(HOST_COMMANDS.windowZoomReset);
    },
};

/** The links the app was opened with or receives while running, reported once each. */
async function onSignInLink(
    listener: (url: string, atStartup?: boolean) => void,
): Promise<void> {
    await onOpenUrl((urls) => {
        for (const url of urls) {
            listener(url);
        }
    });
    const urls = await getCurrent();
    for (const url of urls ?? []) {
        listener(url, true);
    }
}

export function createTauriHost(): AppHost {
    return {
        invoke: invokeCommand,
        native: {
            ...ZOOM_API,
            ...(IS_MOBILE
                ? { saveAppData }
                : { pickKoboDatabase, readKoboProgress }),
        },
        nativeZoom: !IS_MOBILE,
        onSignInLink,
        openUrl,
        resolveCoverSrc: resolveTauriCoverSrc,
    };
}

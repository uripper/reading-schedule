import {
    ACCOUNT_STATUS_SCHEMA,
    ACCOUNT_SYNC_RESULT_SCHEMA,
    type AccountStatus,
} from "@reading-schedule/contracts";
/** Account controls for the native sync engine. Tokens stay in Rust. */
import { invoke } from "@tauri-apps/api/core";
import { getCurrent, onOpenUrl } from "@tauri-apps/plugin-deep-link";
import { openUrl } from "@tauri-apps/plugin-opener";
import {
    chooseAction,
    confirmDestructiveAction,
} from "../../../../packages/frontend/src/renderer/confirm/action-confirm.ts";
import { TAURI_COMMANDS } from "../runtime/tauri-commands.ts";
import { createSignInLinks } from "./sign-in-links.ts";

type SyncChoice = "keep_local" | "use_cloud";

/** The running app's library, which sync saves from and updates in place. */
interface LibraryScreen {
    applySyncedLibrary: (save: () => Promise<void>) => Promise<boolean>;
    flushPendingChanges: () => Promise<boolean>;
}

function node<T extends HTMLElement>(id: string): T {
    const found = document.getElementById(id);
    if (found === null) {
        throw new Error(`Missing account control: ${id}`);
    }
    return found as T;
}

function message(text: string): void {
    node("accountStatus").textContent = text;
}
function errorText(error: unknown): string {
    if (error instanceof Error) {
        return error.message;
    }
    if (typeof error === "string") {
        return error;
    }
    return "Account sync failed. Try again.";
}

async function refresh(): Promise<AccountStatus> {
    const status: AccountStatus = ACCOUNT_STATUS_SCHEMA.parse(
        await invoke<unknown>(TAURI_COMMANDS.accountStatus),
    );
    node("accountEmailForm").hidden =
        status.email !== null || !status.configured;
    node("accountGoogleSignIn").hidden =
        status.email !== null || !status.configured;
    node("accountSyncActions").hidden = status.email === null;
    if (!status.configured) {
        message("Sync is not configured in this build.");
    } else if (status.email === null) {
        message("Sign in to sync your library.");
    } else {
        message(`Signed in as ${status.email}. Sync is ready.`);
    }
    return status;
}

let syncing = false;

/** Skips a sync that would overlap one still running or waiting to be shown. */
async function sync(library: LibraryScreen): Promise<void> {
    if (syncing) {
        return;
    }
    syncing = true;
    try {
        await runSync(library);
    } finally {
        syncing = false;
    }
}

async function showSyncedChanges(library: LibraryScreen): Promise<boolean> {
    return await library.applySyncedLibrary(async () => {
        await invoke(TAURI_COMMANDS.accountApplyChanges);
    });
}

async function runSync(
    library: LibraryScreen,
    choice: SyncChoice | null = null,
): Promise<void> {
    if (!(await library.flushPendingChanges())) {
        message("Finish saving local changes before syncing.");
        return;
    }
    message("Syncing library…");
    try {
        const changed = ACCOUNT_SYNC_RESULT_SCHEMA.parse(
            await invoke<unknown>(TAURI_COMMANDS.accountSyncNow, { choice }),
        );
        if (changed && !(await showSyncedChanges(library))) {
            message(
                "Changes from another device will appear at the next sync.",
            );
            return;
        }
        message("Library is up to date.");
    } catch (error) {
        const detail = errorText(error);
        if (!detail.startsWith("FIRST_SYNC_CONFLICT:")) {
            message(detail);
            return;
        }
        await chooseFirstLibrary(library);
    }
}

async function chooseFirstLibrary(library: LibraryScreen): Promise<void> {
    const choice = await chooseAction({
        title: "Choose a reading library",
        message:
            "This device and the cloud both have books. Use cloud replaces the library on this device and saves a backup of it. Keep this device replaces the cloud library and the library on your other devices.",
        cancelLabel: "Keep this device",
        confirmLabel: "Use cloud",
    });
    if (choice === "dismiss") {
        message("First sync paused until you choose a library.");
        return;
    }
    await runSync(library, choice === "confirm" ? "use_cloud" : "keep_local");
}

function bindEmailForm(): void {
    node<HTMLFormElement>("accountEmailForm").addEventListener(
        "submit",
        (event) => {
            event.preventDefault();
            const email = node<HTMLInputElement>("accountEmail").value.trim();
            invoke(TAURI_COMMANDS.accountRequestEmailLink, { email })
                .then(() => {
                    message(
                        "Check your email and open the sign-in link on this device.",
                    );
                })
                .catch((error: unknown) => message(errorText(error)));
        },
    );
}

function bindGoogleSignIn(): void {
    node("accountGoogleSignIn").addEventListener("click", () => {
        invoke<string>(TAURI_COMMANDS.accountStartGoogleSignIn)
            .then((url) => openUrl(url))
            .then(() => message("Complete Google sign-in in your browser."))
            .catch((error: unknown) => message(errorText(error)));
    });
}

async function completeSignInLink(
    url: string,
    library: LibraryScreen,
): Promise<void> {
    message("Completing sign-in…");
    try {
        await invoke(TAURI_COMMANDS.accountCompleteSignIn, { url });
        await refresh();
        await sync(library);
    } catch (error) {
        message(errorText(error));
    }
}

async function bindSignInLinks(library: LibraryScreen): Promise<void> {
    const links = createSignInLinks(
        (url) => completeSignInLink(url, library),
        globalThis.sessionStorage,
    );
    await onOpenUrl((urls) => {
        for (const url of urls) {
            links
                .open(url)
                .catch((error: unknown) => message(errorText(error)));
        }
    });
    const urls = await getCurrent();
    await Promise.all((urls ?? []).map((url) => links.resume(url)));
}

function bindActions(library: LibraryScreen): void {
    node("accountSyncNow").addEventListener("click", () => {
        sync(library).catch((error: unknown) => message(errorText(error)));
    });
    node("accountSignOut").addEventListener("click", () => {
        invoke(TAURI_COMMANDS.accountSignOut)
            .then(() => refresh())
            .catch((error: unknown) => message(errorText(error)));
    });
    node("accountDeleteCloudData").addEventListener("click", () => {
        deleteCloudData().catch((error: unknown) => message(errorText(error)));
    });
}

async function deleteCloudData(): Promise<void> {
    const confirmed = await confirmDestructiveAction({
        title: "Delete Bartleby cloud data?",
        message:
            "This removes your Bartleby cloud copy. Your local library and shared sign-in account remain.",
        confirmLabel: "Delete cloud copy",
    });
    if (!confirmed) {
        return;
    }
    try {
        await invoke(TAURI_COMMANDS.accountDeleteCloudData);
        await refresh();
        message(
            "Bartleby cloud data deleted. Your local library is still here.",
        );
    } catch (error) {
        message(errorText(error));
    }
}

/** Starts account controls and periodically reconciles signed-in devices. */
export async function startAccountSync(library: LibraryScreen): Promise<void> {
    node("accountNativeControls").hidden = false;
    bindEmailForm();
    bindGoogleSignIn();
    bindActions(library);
    const status = await refresh();
    await bindSignInLinks(library);
    if (status.email !== null) {
        globalThis.setTimeout(() => {
            sync(library).catch((error: unknown) => message(errorText(error)));
        }, 10_000);
    }
    globalThis.setInterval(() => {
        if (document.visibilityState !== "visible") {
            return;
        }
        refresh()
            .then((current) => {
                if (current.email !== null) {
                    return sync(library);
                }
                return undefined;
            })
            .catch((error: unknown) => message(errorText(error)));
    }, 5 * 60_000);
}

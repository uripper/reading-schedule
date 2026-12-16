/** Account controls for the sync engine behind an AppHost. Tokens stay in the host. */
import {
    ACCOUNT_STATUS_SCHEMA,
    ACCOUNT_SYNC_RESULT_SCHEMA,
    HOST_COMMANDS,
    type AccountStatus,
} from "@reading-schedule/contracts";
import type { AppHost } from "../host/host.ts";
import {
    chooseAction,
    confirmDestructiveAction,
} from "../renderer/confirm/action-confirm.ts";
import { createSignInLinks } from "./sign-in-links.ts";

type SyncChoice = "keep_local" | "use_cloud";

/** What account controls act on: the host that runs commands and the library they update. */
interface AccountContext {
    host: AppHost;
    library: LibraryScreen;
}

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

async function refresh(account: AccountContext): Promise<AccountStatus> {
    const status: AccountStatus = ACCOUNT_STATUS_SCHEMA.parse(
        await account.host.invoke<unknown>(HOST_COMMANDS.accountStatus),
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
async function sync(account: AccountContext): Promise<void> {
    if (syncing) {
        return;
    }
    syncing = true;
    try {
        await runSync(account);
    } finally {
        syncing = false;
    }
}

async function showSyncedChanges(account: AccountContext): Promise<boolean> {
    return await account.library.applySyncedLibrary(async () => {
        await account.host.invoke(HOST_COMMANDS.accountApplyChanges);
    });
}

async function runSync(
    account: AccountContext,
    choice: SyncChoice | null = null,
): Promise<void> {
    if (!(await account.library.flushPendingChanges())) {
        message("Finish saving local changes before syncing.");
        return;
    }
    message("Syncing library…");
    try {
        const changed = ACCOUNT_SYNC_RESULT_SCHEMA.parse(
            await account.host.invoke<unknown>(HOST_COMMANDS.accountSyncNow, {
                choice,
            }),
        );
        if (changed && !(await showSyncedChanges(account))) {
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
        await chooseFirstLibrary(account);
    }
}

async function chooseFirstLibrary(account: AccountContext): Promise<void> {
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
    await runSync(account, choice === "confirm" ? "use_cloud" : "keep_local");
}

function bindEmailForm(account: AccountContext): void {
    node<HTMLFormElement>("accountEmailForm").addEventListener(
        "submit",
        (event) => {
            event.preventDefault();
            const email = node<HTMLInputElement>("accountEmail").value.trim();
            account.host
                .invoke(HOST_COMMANDS.accountRequestEmailLink, { email })
                .then(() => {
                    message(
                        "Check your email and open the sign-in link on this device.",
                    );
                })
                .catch((error: unknown) => message(errorText(error)));
        },
    );
}

function bindGoogleSignIn(account: AccountContext): void {
    node("accountGoogleSignIn").addEventListener("click", () => {
        account.host
            .invoke<string>(HOST_COMMANDS.accountStartGoogleSignIn)
            .then((url) => account.host.openUrl(url))
            .then(() => message("Complete Google sign-in in your browser."))
            .catch((error: unknown) => message(errorText(error)));
    });
}

async function completeSignInLink(
    url: string,
    account: AccountContext,
): Promise<void> {
    message("Completing sign-in…");
    try {
        await account.host.invoke(HOST_COMMANDS.accountCompleteSignIn, { url });
        await refresh(account);
        await sync(account);
    } catch (error) {
        message(errorText(error));
    }
}

async function bindSignInLinks(
    account: AccountContext,
    signInCallback: string,
): Promise<void> {
    const links = createSignInLinks(
        signInCallback,
        (url) => completeSignInLink(url, account),
        globalThis.sessionStorage,
    );
    await account.host.onSignInLink((url, atStartup) => {
        const handled =
            atStartup === true ? links.resume(url) : links.open(url);
        handled.catch((error: unknown) => message(errorText(error)));
    });
}

function bindActions(account: AccountContext): void {
    node("accountSyncNow").addEventListener("click", () => {
        sync(account).catch((error: unknown) => message(errorText(error)));
    });
    node("accountSignOut").addEventListener("click", () => {
        account.host
            .invoke(HOST_COMMANDS.accountSignOut)
            .then(() => refresh(account))
            .catch((error: unknown) => message(errorText(error)));
    });
    node("accountDeleteCloudData").addEventListener("click", () => {
        deleteCloudData(account).catch((error: unknown) =>
            message(errorText(error)),
        );
    });
}

async function deleteCloudData(account: AccountContext): Promise<void> {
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
        await account.host.invoke(HOST_COMMANDS.accountDeleteCloudData);
        await refresh(account);
        message(
            "Bartleby cloud data deleted. Your local library is still here.",
        );
    } catch (error) {
        message(errorText(error));
    }
}

/** Starts account controls and periodically reconciles signed-in devices. */
export async function startAccountSync(
    host: AppHost,
    library: LibraryScreen,
): Promise<void> {
    const account: AccountContext = { host, library };
    node("accountNativeControls").hidden = false;
    bindEmailForm(account);
    bindGoogleSignIn(account);
    bindActions(account);
    const status = await refresh(account);
    await bindSignInLinks(account, status.signInCallback);
    if (status.email !== null) {
        globalThis.setTimeout(() => {
            sync(account).catch((error: unknown) => message(errorText(error)));
        }, 10_000);
    }
    globalThis.setInterval(() => {
        if (document.visibilityState !== "visible") {
            return;
        }
        refresh(account)
            .then((current) => {
                if (current.email !== null) {
                    return sync(account);
                }
                return undefined;
            })
            .catch((error: unknown) => message(errorText(error)));
    }, 5 * 60_000);
}

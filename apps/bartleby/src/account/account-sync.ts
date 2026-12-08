import {
    ACCOUNT_SIGN_IN_RESULT_SCHEMA,
    ACCOUNT_STATUS_SCHEMA,
    ACCOUNT_SYNC_RESULT_SCHEMA,
    type AccountSignInResult,
    type AccountStatus,
} from "@reading-schedule/contracts";
/** Account controls for the native encrypted vault. Tokens stay in Rust. */
import { invoke } from "@tauri-apps/api/core";
import {
    chooseAction,
    confirmDestructiveAction,
} from "../../../../packages/frontend/src/renderer/confirm/action-confirm.ts";
import { TAURI_COMMANDS } from "../runtime/tauri-commands.ts";

type SyncChoice = "keep_local" | "use_cloud";
type FlushPendingChanges = () => Promise<boolean>;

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
    node("accountCodeForm").hidden = true;
    node("accountRecoveryForm").hidden =
        status.email === null || status.hasRecoveryKey;
    node("accountSyncActions").hidden = status.email === null;
    if (!status.configured) {
        message("Sync is not configured in this build.");
    } else if (status.email === null) {
        message("Sign in to sync your encrypted reading library.");
    } else if (!status.hasRecoveryKey) {
        message(
            `Signed in as ${status.email}. Enter your recovery key to unlock the cloud copy.`,
        );
    } else {
        message(`Signed in as ${status.email}. Encrypted sync is ready.`);
    }
    return status;
}

async function sync(
    flush: FlushPendingChanges,
    choice: SyncChoice | null = null,
): Promise<void> {
    if (!(await flush())) {
        message("Finish saving local changes before syncing.");
        return;
    }
    message("Syncing encrypted library…");
    try {
        const changed = ACCOUNT_SYNC_RESULT_SCHEMA.parse(
            await invoke<unknown>(TAURI_COMMANDS.accountSyncNow, { choice }),
        );
        if (changed) {
            globalThis.location.reload();
            return;
        }
        message("Encrypted library is up to date.");
    } catch (error) {
        const detail = errorText(error);
        if (!detail.startsWith("FIRST_SYNC_CONFLICT:")) {
            message(detail);
            return;
        }
        await chooseFirstLibrary(flush);
    }
}

async function chooseFirstLibrary(flush: FlushPendingChanges): Promise<void> {
    const choice = await chooseAction({
        title: "Choose a reading library",
        message:
            "This device and the cloud both have books. Choose which library to use for the first sync. A backup of this device's library is saved before replacement.",
        cancelLabel: "Keep this device",
        confirmLabel: "Use cloud",
    });
    if (choice === "dismiss") {
        message("First sync paused until you choose a library.");
        return;
    }
    await sync(flush, choice === "confirm" ? "use_cloud" : "keep_local");
}

function bindEmailForm(): void {
    node<HTMLFormElement>("accountEmailForm").addEventListener(
        "submit",
        (event) => {
            event.preventDefault();
            const email = node<HTMLInputElement>("accountEmail").value.trim();
            invoke(TAURI_COMMANDS.accountRequestCode, { email })
                .then(() => {
                    node("accountCodeForm").hidden = false;
                    message("Check your email for a six-digit sign-in code.");
                })
                .catch((error: unknown) => message(errorText(error)));
        },
    );
}

function bindCodeForm(flush: FlushPendingChanges): void {
    node<HTMLFormElement>("accountCodeForm").addEventListener(
        "submit",
        (event) => {
            event.preventDefault();
            const email = node<HTMLInputElement>("accountEmail").value.trim();
            const code = node<HTMLInputElement>("accountCode").value.trim();
            invoke<unknown>(TAURI_COMMANDS.accountVerifyCode, {
                email,
                code,
            })
                .then((raw) => handleSignInResult(raw, flush))
                .catch((error: unknown) => message(errorText(error)));
        },
    );
}

async function handleSignInResult(
    raw: unknown,
    flush: FlushPendingChanges,
): Promise<void> {
    const result: AccountSignInResult =
        ACCOUNT_SIGN_IN_RESULT_SCHEMA.parse(raw);
    await refresh();
    if (result.recoveryKey !== null) {
        node("accountRecoveryDisplay").hidden = false;
        node("accountNewRecoveryKey").textContent = result.recoveryKey;
        message("Save your recovery key before syncing another device.");
    } else if (result.needsRecoveryKey) {
        message("Enter your recovery key to unlock the cloud copy.");
    } else {
        await sync(flush);
    }
}

function bindRecoveryForm(flush: FlushPendingChanges): void {
    node<HTMLFormElement>("accountRecoveryForm").addEventListener(
        "submit",
        (event) => {
            event.preventDefault();
            const recoveryKey =
                node<HTMLInputElement>("accountRecoveryKey").value.trim();
            invoke(TAURI_COMMANDS.accountEnterRecoveryKey, { recoveryKey })
                .then(async () => {
                    node<HTMLInputElement>("accountRecoveryKey").value = "";
                    await refresh();
                    await sync(flush);
                })
                .catch((error: unknown) => message(errorText(error)));
        },
    );
}

function bindActions(flush: FlushPendingChanges): void {
    node("accountSyncNow").addEventListener("click", () => {
        sync(flush).catch((error: unknown) => message(errorText(error)));
    });
    node("accountSignOut").addEventListener("click", () => {
        invoke(TAURI_COMMANDS.accountSignOut)
            .then(() => {
                node("accountRecoveryDisplay").hidden = true;
                node("accountNewRecoveryKey").textContent = "";
                return refresh();
            })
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
            "This removes your encrypted Bartleby cloud copy. Your local library and shared sign-in account remain.",
        confirmLabel: "Delete cloud copy",
    });
    if (!confirmed) {
        return;
    }
    try {
        await invoke(TAURI_COMMANDS.accountDeleteCloudData);
        node("accountRecoveryDisplay").hidden = true;
        node("accountNewRecoveryKey").textContent = "";
        await refresh();
        message(
            "Bartleby cloud data deleted. Your local library is still here.",
        );
    } catch (error) {
        message(errorText(error));
    }
}

/** Starts account controls and periodically reconciles signed-in devices. */
export async function startAccountSync(
    flush: FlushPendingChanges,
): Promise<void> {
    node("accountNativeControls").hidden = false;
    bindEmailForm();
    bindCodeForm(flush);
    bindRecoveryForm(flush);
    bindActions(flush);
    const status = await refresh();
    if (status.email !== null && status.hasRecoveryKey) {
        globalThis.setTimeout(() => {
            sync(flush).catch((error: unknown) => message(errorText(error)));
        }, 10_000);
    }
    globalThis.setInterval(() => {
        if (document.visibilityState !== "visible") {
            return;
        }
        refresh()
            .then((current) => {
                if (current.email !== null && current.hasRecoveryKey) {
                    return sync(flush);
                }
                return undefined;
            })
            .catch((error: unknown) => message(errorText(error)));
    }, 5 * 60_000);
}

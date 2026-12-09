/** Shows late books in a popup the reader can silence on this device. */
import { topDialog } from "../accessibility/close-top-dialog.ts";
import type { ActionChoice } from "../confirm/action-confirm.ts";
import { chooseAction } from "../confirm/action-confirm.ts";
import { addLog } from "../help.ts";

const SILENCED_KEY = "bartleby.deadline-warning-silenced";
const SILENCED_VALUE = "true";

interface DeadlineNoticeHost {
    ask(this: void, message: string): Promise<ActionChoice>;
    openDialog(this: void): EventTarget | null;
    /** Throws when the browser blocks storage. */
    storage(this: void): Pick<Storage, "getItem" | "setItem">;
}

const PAGE_HOST: DeadlineNoticeHost = {
    ask: (message) =>
        chooseAction({
            cancelLabel: "Don't show again",
            confirmLabel: "OK",
            initialFocus: "confirm",
            message,
            title: "Missed deadlines",
        }),
    openDialog: () => topDialog(document),
    storage: () => globalThis.localStorage,
};

function isSilenced(host: DeadlineNoticeHost): boolean {
    try {
        return host.storage().getItem(SILENCED_KEY) === SILENCED_VALUE;
    } catch {
        // Without storage nothing can have been silenced.
        return false;
    }
}

async function askReader(
    host: DeadlineNoticeHost,
    message: string,
): Promise<void> {
    if ((await host.ask(message)) === "cancel") {
        host.storage().setItem(SILENCED_KEY, SILENCED_VALUE);
    }
}

/**
 * Creates the late-book popup.
 * @param host - Dialogs and storage; the page's own unless testing.
 * @returns Shows a warning, or withdraws it when given an empty message.
 */
export function createDeadlineNotice(
    host: DeadlineNoticeHost = PAGE_HOST,
): (message: string) => void {
    let latest = "";
    let shown = "";
    let isWaiting = false;

    function showLatest(): void {
        if (latest === shown) {
            return;
        }
        const dialog = host.openDialog();
        if (dialog !== null) {
            showAfter(dialog);
            return;
        }
        shown = latest;
        if (latest !== "" && !isSilenced(host)) {
            askReader(host, latest).catch(() => {
                addLog("Could not save your choice to hide this warning.");
            });
        }
    }

    /** Keeps the popup from covering something the reader is filling in. */
    function showAfter(dialog: EventTarget): void {
        if (isWaiting) {
            return;
        }
        isWaiting = true;
        dialog.addEventListener(
            "close",
            () => {
                isWaiting = false;
                showLatest();
            },
            { once: true },
        );
    }

    return (message: string): void => {
        latest = message;
        showLatest();
    };
}

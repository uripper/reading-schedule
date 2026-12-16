/** Presents a short sync result using the existing modal and action styles. */
import { bindDialogFocus } from "../accessibility/a11y-dialog-focus.ts";
import { syncButton, syncElement } from "./dom.ts";

/** Builds a labelled result dialog with a single acknowledgement action. */
function noticeDialog(message: string): HTMLDialogElement {
    const DIALOG = syncElement("dialog");
    DIALOG.setAttribute("aria-labelledby", "sync-notice-title");
    const TITLE = syncElement("h2", message);
    TITLE.id = "sync-notice-title";
    TITLE.className = "dialog-title";
    const ACTIONS = syncElement("div");
    ACTIONS.className = "dialog-actions";
    const ACKNOWLEDGE = syncButton("OK", () => {
        DIALOG.close();
    });
    ACKNOWLEDGE.classList.add("btn-primary");
    ACTIONS.append(ACKNOWLEDGE);
    DIALOG.append(TITLE, ACTIONS);
    return DIALOG;
}

/** Shows a dismissible result and returns focus to the initiating control on close. */
export function showSyncNotice(message: string): void {
    const DIALOG = noticeDialog(message);
    const FOCUS = bindDialogFocus(DIALOG, { initialFocusSelector: "button" });
    DIALOG.addEventListener("close", () => {
        DIALOG.remove();
    });
    document.body.append(DIALOG);
    FOCUS.rememberOpener();
    DIALOG.showModal();
    FOCUS.focusInitialTarget();
}

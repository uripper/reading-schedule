/** Finds and closes the dialog on top, for hosts with a back button. */

const OPEN_DIALOG = "dialog[open]";

type DialogPage = Pick<Document, "activeElement" | "querySelectorAll">;

/** A modal dialog holds focus, so the focused one is on top. */
export function topDialog(page: DialogPage): HTMLDialogElement | null {
    const focused =
        page.activeElement?.closest<HTMLDialogElement>(OPEN_DIALOG) ?? null;
    return (
        focused ??
        [...page.querySelectorAll<HTMLDialogElement>(OPEN_DIALOG)].at(-1) ??
        null
    );
}

/**
 * Cancels the dialog on top, as Escape would.
 * @param page - Document to look in.
 * @returns Whether a dialog was open.
 */
export function closeTopDialog(page: DialogPage = document): boolean {
    const dialog = topDialog(page);
    if (dialog === null) {
        return false;
    }
    // A dialog that prevents this closes itself, or is too busy to close.
    if (dialog.dispatchEvent(new Event("cancel", { cancelable: true }))) {
        dialog.close();
    }
    return true;
}

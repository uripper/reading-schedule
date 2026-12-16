/** A field the reader fills in before confirming. */
interface ActionConfirmField {
    /** Whether the entered value may be saved; shows the reader why not. */
    accepts(this: void): boolean;
    input: HTMLInputElement;
    nodes: HTMLElement[];
}

interface ActionConfirmOptions {
    cancelLabel?: string;
    confirmLabel: string;
    confirmStyle?: "danger";
    field?: ActionConfirmField;
    /** Button focused first; Cancel unless set. */
    initialFocus?: "confirm";
    message: string;
    title: string;
    warning?: string;
}

const CANCEL_LABEL = "Cancel";
const DESTRUCTIVE_WARNING = "This action cannot be undone.";
const OPEN_ATTRIBUTE = "open";
const TITLE_ID = "actionConfirmTitle";

interface ConfirmDialogNodes {
    cancelButton: HTMLButtonElement;
    closeButton: HTMLButtonElement;
    confirmButton: HTMLButtonElement;
    dialog: HTMLDialogElement;
}

/** Which button answered a dialog; "dismiss" is its X, Escape, or back. */
export type ActionChoice = "cancel" | "confirm" | "dismiss";

type FinishConfirm = (choice: ActionChoice) => void;

function appendTextNode(
    parent: HTMLElement,
    className: string,
    text: string,
): void {
    const NODE = document.createElement("p");
    NODE.className = className;
    NODE.textContent = text;
    parent.append(NODE);
}

function titleBar(title: string): HTMLElement {
    const BAR = document.createElement("header");
    BAR.className = "dialog-header action-confirm-titlebar";
    const TITLE = document.createElement("h2");
    TITLE.className = "dialog-title";
    TITLE.id = TITLE_ID;
    TITLE.textContent = title;
    BAR.append(TITLE);
    return BAR;
}

function buttonNode(className: string, label: string): HTMLButtonElement {
    const BUTTON = document.createElement("button");
    BUTTON.type = "button";
    BUTTON.className = className;
    BUTTON.textContent = label;
    return BUTTON;
}

function closeIcon(): HTMLElement {
    const ICON = document.createElement("span");
    ICON.className = "icon icon-x";
    ICON.setAttribute("aria-hidden", "true");
    return ICON;
}

function appendWarning(body: HTMLElement, warning: string | undefined): void {
    if (warning === undefined) {
        return;
    }
    appendTextNode(body, "dialog-warning action-confirm-warning", warning);
}

function dialogBody(options: ActionConfirmOptions): HTMLElement {
    const BODY = document.createElement("section");
    BODY.className = "dialog-body";
    appendTextNode(BODY, "action-confirm-message", options.message);
    appendWarning(BODY, options.warning);
    BODY.append(...(options.field?.nodes ?? []));
    return BODY;
}

function dialogActions(options: ActionConfirmOptions): {
    actions: HTMLElement;
    cancelButton: HTMLButtonElement;
    confirmButton: HTMLButtonElement;
} {
    const ACTIONS = document.createElement("footer");
    ACTIONS.className = "dialog-actions";
    const CANCEL_BUTTON = buttonNode(
        "btn btn-quiet action-confirm-cancel",
        options.cancelLabel ?? CANCEL_LABEL,
    );
    const CONFIRM_BUTTON = buttonNode(
        "btn btn-primary action-confirm-accept",
        options.confirmLabel,
    );
    if (options.confirmStyle !== undefined) {
        CONFIRM_BUTTON.classList.add(`btn-${options.confirmStyle}`);
    }
    ACTIONS.append(CANCEL_BUTTON, CONFIRM_BUTTON);
    return {
        actions: ACTIONS,
        cancelButton: CANCEL_BUTTON,
        confirmButton: CONFIRM_BUTTON,
    };
}

function createConfirmDialog(
    options: ActionConfirmOptions,
): ConfirmDialogNodes {
    const DIALOG = document.createElement("dialog");
    DIALOG.className = "action-confirm-dialog";
    DIALOG.setAttribute("aria-labelledby", TITLE_ID);
    const TITLE_BAR = titleBar(options.title);
    const CLOSE_BUTTON = buttonNode(
        "btn btn-icon btn-quiet action-confirm-close",
        "",
    );
    CLOSE_BUTTON.append(closeIcon());
    CLOSE_BUTTON.setAttribute("aria-label", "Close");
    TITLE_BAR.append(CLOSE_BUTTON);
    const BODY = dialogBody(options);
    const ACTIONS = dialogActions(options);
    DIALOG.append(TITLE_BAR, BODY, ACTIONS.actions);
    return {
        cancelButton: ACTIONS.cancelButton,
        closeButton: CLOSE_BUTTON,
        confirmButton: ACTIONS.confirmButton,
        dialog: DIALOG,
    };
}

function removeDialog(dialog: HTMLDialogElement): void {
    if (dialog.parentElement !== null) {
        dialog.parentElement.removeChild(dialog);
    }
}

function closeDialog(dialog: HTMLDialogElement): void {
    if (dialog.open && typeof dialog.close === "function") {
        dialog.close();
        return;
    }
    removeDialog(dialog);
}

function openDialog(dialog: HTMLDialogElement): void {
    document.body.append(dialog);
    if (typeof dialog.showModal === "function") {
        dialog.showModal();
        return;
    }
    dialog.setAttribute(OPEN_ATTRIBUTE, OPEN_ATTRIBUTE);
}

function bindConfirmDialogEvents(
    nodes: ConfirmDialogNodes,
    finish: FinishConfirm,
): void {
    nodes.cancelButton.addEventListener("click", () => {
        finish("cancel");
    });
    nodes.closeButton.addEventListener("click", () => {
        finish("dismiss");
    });
    nodes.confirmButton.addEventListener("click", () => {
        finish("confirm");
    });
    nodes.dialog.addEventListener("cancel", (event) => {
        event.preventDefault();
        finish("dismiss");
    });
}

/** Saves a filled-in field with Enter. */
function bindFieldEnter(
    input: HTMLInputElement,
    confirmButton: HTMLButtonElement,
): void {
    input.addEventListener("keydown", (event) => {
        if (event.key === "Enter") {
            event.preventDefault();
            confirmButton.click();
        }
    });
}

function finishOnce(
    nodes: ConfirmDialogNodes,
    resolve: (value: ActionChoice) => void,
): FinishConfirm {
    let resolved = false;
    return (choice: ActionChoice): void => {
        if (resolved) {
            return;
        }
        resolved = true;
        closeDialog(nodes.dialog);
        removeDialog(nodes.dialog);
        resolve(choice);
    };
}

function focusInitialButton(
    nodes: ConfirmDialogNodes,
    options: ActionConfirmOptions,
): void {
    if (options.initialFocus === "confirm") {
        nodes.confirmButton.focus();
        return;
    }
    nodes.cancelButton.focus();
}

/**
 * Opens the shared dialog and tells its two buttons and dismissal apart.
 * @param options - Dialog copy and optional warning text.
 * @returns How the reader answered.
 */
export function chooseAction(
    options: ActionConfirmOptions,
): Promise<ActionChoice> {
    return new Promise((resolve) => {
        const NODES = createConfirmDialog(options);
        const FINISH = finishOnce(NODES, resolve);
        const FIELD = options.field;
        bindConfirmDialogEvents(NODES, (choice) => {
            if (
                choice !== "confirm" ||
                FIELD === undefined ||
                FIELD.accepts()
            ) {
                FINISH(choice);
            }
        });
        openDialog(NODES.dialog);
        if (FIELD === undefined) {
            focusInitialButton(NODES, options);
            return;
        }
        bindFieldEnter(FIELD.input, NODES.confirmButton);
        FIELD.input.focus();
    });
}

/**
 * Opens the shared confirmation dialog.
 * @param options - Dialog copy and optional warning text.
 * @returns Whether the user confirmed the action.
 */
export async function confirmAction(
    options: ActionConfirmOptions,
): Promise<boolean> {
    return (await chooseAction(options)) === "confirm";
}

/**
 * Opens a confirmation dialog with the standard irreversible-action warning.
 * @param options - Dialog copy for a destructive action.
 * @returns Whether the user confirmed the action.
 */
export function confirmDestructiveAction(
    options: ActionConfirmOptions,
): Promise<boolean> {
    return confirmAction({
        ...options,
        confirmStyle: "danger",
        warning: DESTRUCTIVE_WARNING,
    });
}

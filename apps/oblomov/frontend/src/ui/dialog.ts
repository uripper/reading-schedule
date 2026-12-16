/** Modal dialogs: named after their heading, and gone from the page however they are closed (Escape included). */
import { button, h } from "../dom.ts";

let dialogCount = 0;

/** Opens a modal named by `label`, followed by `content`. */
export function openDialog(
    label: HTMLElement,
    ...content: Node[]
): HTMLDialogElement {
    dialogCount += 1;
    label.id = `dialog-label-${dialogCount}`;
    const dialog = h(
        "dialog",
        { class: "dialog", "aria-labelledby": label.id },
        label,
        ...content,
    );
    dialog.addEventListener("close", () => dialog.remove());
    document.body.append(dialog);
    dialog.showModal();
    return dialog;
}

/** Closes and removes a dialog straight away (the close event may come later). */
export function closeDialog(dialog: HTMLDialogElement): void {
    dialog.close();
    dialog.remove();
}

/** One answer to a question: its button label, what it does, and its button style. */
export interface Choice {
    readonly label: string;
    readonly action: () => void;
    readonly className: string;
}

/** Asks a question with one button per answer. Escape answers nothing. */
export function ask(message: string, choices: readonly Choice[]): void {
    const dialog = openDialog(h("p", {}, message));
    dialog.append(
        ...choices.map((choice) =>
            button(
                choice.label,
                () => {
                    closeDialog(dialog);
                    choice.action();
                },
                choice.className,
            ),
        ),
    );
}

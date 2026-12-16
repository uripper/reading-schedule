import type { CardHandlers } from "../../types/types.ts";

const MASS_SELECTED_CLASS = "is-mass-selected";

function bindEditButtons(rootNode: HTMLElement, handlers: CardHandlers): void {
    for (const BUTTON of rootNode.querySelectorAll<HTMLButtonElement>(
        ".edit-book-btn",
    )) {
        BUTTON.addEventListener("click", () => {
            handlers.onEdit(BUTTON.dataset.bookId ?? "");
        });
    }
}

function bindMassEditInputs(
    rootNode: HTMLElement,
    handlers: CardHandlers,
): void {
    for (const INPUT of rootNode.querySelectorAll<HTMLInputElement>(
        ".book-mass-select",
    )) {
        INPUT.addEventListener("change", () => {
            handlers.onMassEditSelection?.(
                INPUT.dataset.bookId ?? "",
                INPUT.checked,
            );
            INPUT.closest<HTMLElement>(".book-card")?.classList.toggle(
                MASS_SELECTED_CLASS,
                INPUT.checked,
            );
        });
    }
}

/**
 * Wires edit and mass-select handlers for rendered book cards.
 * @param rootNode - Root container containing card elements.
 * @param handlers - Callback handlers for card actions.
 */
export function bindCardEvents(
    rootNode: HTMLElement,
    handlers: CardHandlers,
): void {
    bindEditButtons(rootNode, handlers);
    bindMassEditInputs(rootNode, handlers);
}

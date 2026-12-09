/** Builds the Schedule card’s Library disclosure. */
import { revealBookInLibrary } from "../books/controller.ts";
import { CONTENT_WIDTH, syncFloatingMenu } from "../floating_menu.ts";

/** Closes the disclosure when focus leaves its trigger and action. */
function closeOnBlur(menu: HTMLDetailsElement, event: FocusEvent): void {
    if (
        !(event.relatedTarget instanceof Node) ||
        menu.contains(event.relatedTarget)
    ) {
        return;
    }
    const MENU = menu;
    MENU.open = false;
}

/** Builds the keyboard-accessible trigger for the disclosure. */
function menuTrigger(title: string): HTMLElement {
    const TRIGGER = document.createElement("summary");
    TRIGGER.className = "btn btn-icon";
    TRIGGER.setAttribute("aria-label", `Session actions: ${title}`);
    const ICON = document.createElement("span");
    ICON.className = "icon icon-ellipsis";
    ICON.setAttribute("aria-hidden", "true");
    TRIGGER.append(ICON);
    return TRIGGER;
}

/** Links to the book that owns the session. */
function libraryAction(
    bookId: string,
    menu: HTMLDetailsElement,
): HTMLButtonElement {
    const LIBRARY = document.createElement("button");
    LIBRARY.type = "button";
    LIBRARY.className = "menu-option menu-option-inline";
    LIBRARY.textContent = "See book in library";
    const MENU = menu;
    LIBRARY.onclick = () => {
        MENU.open = false;
        revealBookInLibrary(bookId);
    };
    return LIBRARY;
}

/** Builds the single-action overflow menu for a session with a Library book. */
export function sessionMenu(bookId: string, title: string): HTMLDetailsElement {
    const MENU = document.createElement("details");
    MENU.className = "day-session-menu";
    const TRIGGER = menuTrigger(title);
    MENU.addEventListener("focusout", (event) => {
        closeOnBlur(MENU, event);
    });
    MENU.onkeydown = (event) => {
        if (event.key === "Escape" && MENU.open) {
            MENU.open = false;
            TRIGGER.focus();
        }
    };
    const ACTIONS = document.createElement("div");
    ACTIONS.className = "menu";
    ACTIONS.dataset.floatingWidth = CONTENT_WIDTH;
    ACTIONS.append(libraryAction(bookId, MENU));
    MENU.addEventListener("toggle", () => {
        syncFloatingMenu(ACTIONS, TRIGGER, MENU.open);
    });
    MENU.append(TRIGGER, ACTIONS);
    return MENU;
}

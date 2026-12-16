/** Creates (once) the Library mass-edit buttons: the toggle and the docked bar's actions. */

const ADD_VISIBLE_BUTTON_ID = "booksMassEditAddVisibleBtn";
const MASS_EDIT_BUTTON_ID = "booksMassEditBtn";
const EDIT_BUTTON_ID = "booksMassEditFloatingBtn";
const INACTIVE_LABEL = "Mass edit";

interface ButtonSpec {
    readonly className: string;
    readonly id: string;
}

/** Returns the button with this id, creating it in its holder on first use. */
function ensureButton(
    holder: HTMLElement,
    { className, id }: ButtonSpec,
): HTMLButtonElement {
    const EXISTING = document.getElementById(id);
    if (EXISTING instanceof HTMLButtonElement) {
        return EXISTING;
    }
    const BUTTON = document.createElement("button");
    BUTTON.id = id;
    BUTTON.type = "button";
    BUTTON.className = className;
    holder.append(BUTTON);
    return BUTTON;
}

/** Returns the Mass Edit toggle beside Add Book. */
export function ensureToggleButton(actions: HTMLElement): HTMLButtonElement {
    const BUTTON = ensureButton(actions, {
        className: "btn",
        id: MASS_EDIT_BUTTON_ID,
    });
    BUTTON.textContent = INACTIVE_LABEL;
    return BUTTON;
}

/** Returns the button that selects every visible book. */
export function ensureAddVisibleButton(bar: HTMLElement): HTMLButtonElement {
    return ensureButton(bar, { className: "btn", id: ADD_VISIBLE_BUTTON_ID });
}

/** Returns the Edit Books button. */
export function ensureEditButton(bar: HTMLElement): HTMLButtonElement {
    return ensureButton(bar, {
        className: "btn btn-primary",
        id: EDIT_BUTTON_ID,
    });
}

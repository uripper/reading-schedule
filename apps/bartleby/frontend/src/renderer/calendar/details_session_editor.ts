/** Turns a Schedule figure into a button that becomes a number field. */

export interface SessionNumberEditor {
    /** Holds the figure's value and unit until it is edited. */
    figure: HTMLElement;
    input: HTMLInputElement;
    label: () => string;
    resetInput: () => void;
    save: () => boolean;
    /** Title of the book whose session is edited. */
    subject: string;
    value: HTMLElement;
}

interface EditorButtons {
    edit: HTMLButtonElement;
    save: HTMLButtonElement;
}

/** Swaps the value and number field in place and names their actions. */
function setEditing(
    editor: SessionNumberEditor,
    buttons: EditorButtons,
    editing: boolean,
): void {
    const { input, value } = editor;
    const { edit: EDIT, save: SAVE } = buttons;
    input.hidden = !editing;
    SAVE.hidden = !editing;
    value.hidden = editing;
    EDIT.hidden = editing;
    EDIT.title = `Edit ${editor.label()}`;
    SAVE.title = `Save ${editor.label()}`;
    const FIGURE = Array.from(EDIT.children, (part) => part.textContent);
    EDIT.setAttribute(
        "aria-label",
        `${EDIT.title}, ${FIGURE.join(" ").trim()}: ${editor.subject}`,
    );
    SAVE.setAttribute("aria-label", `${SAVE.title}: ${editor.subject}`);
    if (editing) {
        input.focus();
        input.select();
    }
}

/** Enter submits the field and Escape restores the last committed value. */
function bindEditorEvents(
    form: HTMLFormElement,
    editor: SessionNumberEditor,
    buttons: EditorButtons,
): void {
    const FORM = form;
    const { input } = editor;
    const CLOSE = (): void => {
        setEditing(editor, buttons, false);
        buttons.edit.focus();
    };
    buttons.edit.onclick = () => {
        setEditing(editor, buttons, true);
    };
    input.onkeydown = (event) => {
        if (event.key === "Escape") {
            event.preventDefault();
            editor.resetInput();
            CLOSE();
        }
    };
    FORM.onsubmit = (event) => {
        event.preventDefault();
        if (!input.hidden && editor.save()) {
            CLOSE();
        }
    };
}

function editButton(): HTMLButtonElement {
    const EDIT = document.createElement("button");
    EDIT.type = "button";
    EDIT.className = "btn btn-figure btn-session-edit";
    return EDIT;
}

function saveButton(): HTMLButtonElement {
    const SAVE = document.createElement("button");
    SAVE.type = "submit";
    SAVE.className = "btn btn-icon btn-session-save";
    const ICON = document.createElement("span");
    ICON.className = "icon icon-check";
    ICON.setAttribute("aria-hidden", "true");
    SAVE.append(ICON);
    return SAVE;
}

/** Adds inline editing and returns a way to close it after changing units. */
export function bindSessionNumberEditor(
    form: HTMLFormElement,
    editor: SessionNumberEditor,
): () => void {
    const BUTTONS = { edit: editButton(), save: saveButton() };
    BUTTONS.edit.append(...editor.figure.children);
    editor.figure.append(BUTTONS.edit, editor.input, BUTTONS.save);
    bindEditorEvents(form, editor, BUTTONS);
    setEditing(editor, BUTTONS, false);
    return () => setEditing(editor, BUTTONS, false);
}

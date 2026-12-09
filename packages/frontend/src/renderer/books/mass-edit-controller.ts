import type { Book, BookMassEditOptions } from "../../types/types.ts";
import { el } from "../dom.ts";
import {
    ensureAddVisibleButton,
    ensureEditButton,
    ensureToggleButton,
} from "./mass-edit-buttons.ts";
import { publishMassEditSelection } from "./mass-edit-selection.ts";

const ADD_VISIBLE_LABEL_SINGLE = "Add 1 Book";
const SELECTED_LABEL_SINGLE = "Edit 1 Book";
const INACTIVE_LABEL = "Mass Edit";
const ACTIVE_LABEL = "Cancel Mass Edit";

interface MassEditState {
    active: boolean;
    selectedBookIds: Set<string>;
    visibleBookIds: string[];
}

interface MassEditButtons {
    addBook: HTMLElement;
    addVisible: HTMLButtonElement;
    bar: HTMLElement;
    edit: HTMLButtonElement;
    toggle: HTMLButtonElement;
}

export interface MassEditController extends BookMassEditOptions {
    syncVisibleBooks(books: Book[]): void;
}

interface CreateMassEditControllerArgs {
    onBulkEdit(bookIds: string[]): void;
    onSingleEdit(bookId: string, navigationBookIds: string[]): void;
    rerender(this: void): void;
}

function bookId(book: Book): string {
    return String(book.book_id || "");
}

function selectedVisibleBookIds(state: MassEditState): string[] {
    return state.visibleBookIds.filter((bookIdValue) => {
        return state.selectedBookIds.has(bookIdValue);
    });
}

function editLabel(count: number): string {
    if (count === 1) {
        return SELECTED_LABEL_SINGLE;
    }
    return `Edit ${count} Books`;
}

function addVisibleLabel(count: number): string {
    if (count === 1) {
        return ADD_VISIBLE_LABEL_SINGLE;
    }
    return `Add ${count} Books`;
}

function allVisibleBooksSelected(state: MassEditState): boolean {
    if (state.visibleBookIds.length === 0) {
        return false;
    }
    return state.visibleBookIds.every((bookIdValue) => {
        return state.selectedBookIds.has(bookIdValue);
    });
}

function setToggleButtonState(
    state: MassEditState,
    { addBook, bar, toggle }: MassEditButtons,
): void {
    const BAR = bar;
    const TOGGLE = toggle;
    BAR.hidden = !state.active;
    TOGGLE.textContent = INACTIVE_LABEL;
    if (state.active) {
        TOGGLE.textContent = ACTIVE_LABEL;
    }
    // Edit Books is the one primary action while books are being picked.
    addBook.classList.toggle("btn-primary", !state.active);
}

function setAddVisibleButtonState(
    state: MassEditState,
    buttons: MassEditButtons,
): void {
    const ADD_VISIBLE = buttons.addVisible;
    const VISIBLE_COUNT = state.visibleBookIds.length;
    ADD_VISIBLE.hidden = VISIBLE_COUNT === 0;
    ADD_VISIBLE.disabled = allVisibleBooksSelected(state);
    ADD_VISIBLE.textContent = addVisibleLabel(VISIBLE_COUNT);
}

function setEditButtonState(
    state: MassEditState,
    buttons: MassEditButtons,
): void {
    const EDIT = buttons.edit;
    const SELECTED_COUNT = selectedVisibleBookIds(state).length;
    EDIT.hidden = SELECTED_COUNT === 0;
    EDIT.textContent = editLabel(SELECTED_COUNT);
}

function updateButtons(state: MassEditState, buttons: MassEditButtons): void {
    setToggleButtonState(state, buttons);
    setAddVisibleButtonState(state, buttons);
    setEditButtonState(state, buttons);
    publishMassEditSelection(state.active, selectedVisibleBookIds(state));
}

function pruneHiddenSelections(state: MassEditState): void {
    const VISIBLE_IDS = new Set(state.visibleBookIds);
    for (const BOOK_ID of Array.from(state.selectedBookIds)) {
        if (!VISIBLE_IDS.has(BOOK_ID)) {
            state.selectedBookIds.delete(BOOK_ID);
        }
    }
}

function setActive(
    state: MassEditState,
    active: boolean,
    rerender: () => void,
): void {
    const NEXT_STATE = state;
    NEXT_STATE.active = active;
    if (!active) {
        NEXT_STATE.selectedBookIds.clear();
    }
    rerender();
}

function toggleSelection(
    state: MassEditState,
    bookIdValue: string,
    selected: boolean,
): void {
    if (selected) {
        state.selectedBookIds.add(bookIdValue);
        return;
    }
    state.selectedBookIds.delete(bookIdValue);
}

function addVisibleBooks(state: MassEditState): void {
    for (const BOOK_ID of state.visibleBookIds) {
        state.selectedBookIds.add(BOOK_ID);
    }
}

function handleBookSelectionChange(options: {
    bookIdValue: string;
    buttons: MassEditButtons;
    selected: boolean;
    state: MassEditState;
}): void {
    toggleSelection(options.state, options.bookIdValue, options.selected);
    updateButtons(options.state, options.buttons);
}

function syncVisibleState(
    state: MassEditState,
    buttons: MassEditButtons,
    books: Book[],
): void {
    const NEXT_STATE = state;
    NEXT_STATE.visibleBookIds = books.map(bookId).filter(Boolean);
    pruneHiddenSelections(NEXT_STATE);
    updateButtons(NEXT_STATE, buttons);
}

function submitSelection(
    state: MassEditState,
    args: CreateMassEditControllerArgs,
): void {
    const IDS = selectedVisibleBookIds(state);
    if (IDS.length === 0) {
        return;
    }
    setActive(state, false, args.rerender);
    if (IDS.length === 1) {
        args.onSingleEdit(IDS[0] ?? "", state.visibleBookIds);
        return;
    }
    args.onBulkEdit(IDS);
}

function createMassEditState(): MassEditState {
    return {
        active: false,
        selectedBookIds: new Set(),
        visibleBookIds: [],
    };
}

function bindMassEditButtons(options: {
    args: CreateMassEditControllerArgs;
    buttons: MassEditButtons;
    state: MassEditState;
}): void {
    const STATE = options.state;
    options.buttons.toggle.onclick = (): void => {
        setActive(STATE, !STATE.active, options.args.rerender);
    };
    options.buttons.addVisible.onclick = (): void => {
        addVisibleBooks(STATE);
        options.args.rerender();
    };
    options.buttons.edit.onclick = (): void => {
        submitSelection(STATE, options.args);
    };
}

function massEditControllerApi(
    state: MassEditState,
    buttons: MassEditButtons,
): MassEditController {
    const STATE = state;
    return {
        get active(): boolean {
            return STATE.active;
        },
        onBookSelectionChange(bookIdValue, selected): void {
            handleBookSelectionChange({
                bookIdValue,
                buttons,
                selected,
                state: STATE,
            });
        },
        get selectedBookIds(): ReadonlySet<string> {
            return new Set(STATE.selectedBookIds);
        },
        syncVisibleBooks(books: Book[]): void {
            syncVisibleState(STATE, buttons, books);
        },
    };
}

export function createMassEditController(
    args: CreateMassEditControllerArgs,
): MassEditController {
    const STATE = createMassEditState();
    const BAR = el("booksMassEditBar");
    const BUTTONS: MassEditButtons = {
        addBook: el("addBookBtn"),
        addVisible: ensureAddVisibleButton(BAR),
        bar: BAR,
        edit: ensureEditButton(BAR),
        toggle: ensureToggleButton(el("booksActions")),
    };
    bindMassEditButtons({
        args,
        buttons: BUTTONS,
        state: STATE,
    });
    return massEditControllerApi(STATE, BUTTONS);
}

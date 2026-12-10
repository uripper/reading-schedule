/** Builds the Library toolbar controls: keyword search, filters, and sorting. */
import type { OptionDefinition } from "../../types/types.ts";
import { hintDot } from "../hint-dot.ts";
import { KEYWORD_SEARCH_HINT } from "./keyword-search.ts";
import { SORT_DIRECTION_ASC, SORT_DIRECTION_DESC } from "./sort.ts";
import { GROUP_OPTIONS_BASE, SORT_OPTIONS } from "./toolbar_options.ts";

const SEARCH_PLACEHOLDER = "Search title, author, and more";
/** Hides a label whose select already says what it filters. */
const HIDDEN_LABEL_CLASS = "visually-hidden";

/**
 * Creates a standard `<option>` element.
 * @param value - Option value attribute.
 * @param label - Visible option label text.
 * @returns Configured option node.
 */
function createOptionNode(value: string, label: string): HTMLOptionElement {
    const OPTION = document.createElement("option");
    OPTION.value = value;
    OPTION.textContent = label;
    return OPTION;
}

/**
 * Creates a labeled toolbar `<select>` control from option definitions.
 * @param labelText - Label text.
 * @param selectId - DOM id assigned to select element.
 * @param options - Options used to populate the select.
 * @returns Label/select pair ready for toolbar insertion.
 */
function createLabeledSelect(
    labelText: string,
    selectId: string,
    options: OptionDefinition[],
): {
    label: HTMLLabelElement;
    select: HTMLSelectElement;
    text: HTMLSpanElement;
} {
    const LABEL = document.createElement("label");
    LABEL.className = "books-control";
    const TEXT = document.createElement("span");
    TEXT.textContent = labelText;
    const SELECT = document.createElement("select");
    SELECT.id = selectId;
    SELECT.className = "books-control-select";

    for (const OPTION of options) {
        SELECT.append(createOptionNode(OPTION.value, OPTION.label));
    }
    LABEL.append(TEXT, SELECT);
    return { label: LABEL, select: SELECT, text: TEXT };
}

/**
 * Creates a filter whose options name what they filter, so its label is only
 * for screen readers.
 * @param labelText - Label text.
 * @param selectId - DOM id assigned to select element.
 * @returns Label/select pair ready for toolbar insertion.
 */
function createFilterSelect(
    labelText: string,
    selectId: string,
): ReturnType<typeof createLabeledSelect> {
    const FILTER = createLabeledSelect(labelText, selectId, []);
    FILTER.text.className = HIDDEN_LABEL_CLASS;
    return FILTER;
}

/**
 * Creates the toolbar keyword search: a field with its icon and a `?` hint.
 * @param labelText - Label text.
 * @param inputId - DOM id assigned to input element.
 * @param hint - Help text listing what the search matches.
 * @returns Field/input pair ready for toolbar insertion.
 */
function createSearchField(
    labelText: string,
    inputId: string,
    hint: string,
): { field: HTMLElement; input: HTMLInputElement } {
    const FIELD = document.createElement("div");
    FIELD.className = "field-search books-control-search";
    const ICON = document.createElement("span");
    ICON.className = "icon icon-search";
    ICON.setAttribute("aria-hidden", "true");
    const INPUT = document.createElement("input");
    INPUT.type = "search";
    INPUT.id = inputId;
    INPUT.autocomplete = "off";
    INPUT.placeholder = SEARCH_PLACEHOLDER;
    INPUT.setAttribute("aria-label", labelText);
    FIELD.append(ICON, INPUT);
    const DOT = hintDot(hint);
    if (DOT !== null) {
        FIELD.append(DOT);
    }
    return { field: FIELD, input: INPUT };
}

/**
 * Resolves or creates the toolbar controls wrapper element.
 * @param toolbar - Toolbar root element.
 * @returns Existing or newly created controls wrapper.
 */
function createControlsWrap(toolbar: HTMLElement): HTMLElement {
    const EXISTING = toolbar.querySelector<HTMLElement>(".books-controls");
    if (EXISTING instanceof HTMLElement) {
        return EXISTING;
    }
    const WRAP = document.createElement("div");
    WRAP.className = "books-controls";
    toolbar.append(WRAP);
    return WRAP;
}

/**
 * Creates one arrow of the sort direction toggle.
 * @param direction - Direction this arrow represents.
 * @param arrow - Arrow icon name (`up` or `down`).
 * @returns Arrow icon.
 */
function sortDirectionArrow(direction: string, arrow: string): HTMLSpanElement {
    const ICON = document.createElement("span");
    ICON.className = `icon icon-arrow-${arrow} is-${direction}`;
    ICON.setAttribute("aria-hidden", "true");
    return ICON;
}

/**
 * Creates the sort direction toggle button.
 * @returns Configured button element.
 */
function sortDirectionButton(): HTMLButtonElement {
    const BUTTON = document.createElement("button");
    BUTTON.type = "button";
    BUTTON.className = "btn btn-icon books-sort-direction-btn";
    BUTTON.id = "booksSortDirectionBtn";
    BUTTON.append(
        sortDirectionArrow(SORT_DIRECTION_ASC, "up"),
        sortDirectionArrow(SORT_DIRECTION_DESC, "down"),
    );
    return BUTTON;
}

/**
 * Creates the keyword, status, shelf, and collection filter controls.
 * @returns Labeled filter controls.
 */
function filterControls() {
    const TITLE_FILTER = createSearchField(
        "Search",
        "booksTitleFilterInput",
        KEYWORD_SEARCH_HINT,
    );
    const SHELF = createFilterSelect("Shelf", "booksShelfFilterSelect");
    const COLLECTION = createFilterSelect(
        "Collections",
        "booksCollectionFilterSelect",
    );
    const STATUS = createFilterSelect("Status", "booksStatusFilterSelect");
    return {
        collection: COLLECTION,
        shelf: SHELF,
        status: STATUS,
        titleFilter: TITLE_FILTER,
    };
}

/**
 * Creates the sort and grouping controls.
 * @returns Labeled sorting controls.
 */
function sortingControls() {
    const SORT_BY = createLabeledSelect(
        "Sort",
        "booksSortBySelect",
        SORT_OPTIONS,
    );
    const GROUP_BY = createLabeledSelect(
        "Group by",
        "booksGroupBySelect",
        GROUP_OPTIONS_BASE,
    );
    return {
        groupBy: GROUP_BY,
        sortBy: SORT_BY,
        sortDirectionBtn: sortDirectionButton(),
    };
}

/**
 * Creates every Library toolbar control.
 * @returns Filter and sorting controls.
 */
function toolbarControls() {
    return {
        ...filterControls(),
        ...sortingControls(),
    };
}

/**
 * Keeps related controls together.
 * @param className - Cluster class.
 * @param controls - Controls in the cluster.
 * @returns Cluster element.
 */
function controlCluster(
    className: string,
    ...controls: HTMLElement[]
): HTMLElement {
    const CLUSTER = document.createElement("div");
    CLUSTER.className = `books-cluster ${className}`;
    CLUSTER.append(...controls);
    return CLUSTER;
}

/**
 * Replaces the toolbar wrapper contents with the given controls.
 * @param wrap - Toolbar controls wrapper.
 * @param controls - Controls to render.
 */
function replaceToolbarChildren(
    wrap: HTMLElement,
    controls: ReturnType<typeof toolbarControls>,
): void {
    const SECONDARY = document.createElement("div");
    SECONDARY.className = "books-secondary-controls";
    SECONDARY.append(
        controlCluster(
            "books-filters",
            controls.shelf.label,
            controls.collection.label,
            controls.status.label,
        ),
        controlCluster(
            "books-sorting",
            controls.sortBy.label,
            controls.sortDirectionBtn,
            controls.groupBy.label,
        ),
    );
    wrap.replaceChildren(controls.titleFilter.field, SECONDARY);
}

/**
 * Extracts the interactive elements the controller reads from the toolbar.
 * @param controls - Rendered toolbar controls.
 * @returns Toolbar element references.
 */
function toolbarControlRefs(controls: ReturnType<typeof toolbarControls>): {
    collectionFilterSelect: HTMLSelectElement;
    groupBySelect: HTMLSelectElement;
    shelfFilterSelect: HTMLSelectElement;
    sortBySelect: HTMLSelectElement;
    sortDirectionBtn: HTMLButtonElement;
    statusFilterSelect: HTMLSelectElement;
    titleFilterInput: HTMLInputElement;
} {
    return {
        collectionFilterSelect: controls.collection.select,
        groupBySelect: controls.groupBy.select,
        shelfFilterSelect: controls.shelf.select,
        sortBySelect: controls.sortBy.select,
        sortDirectionBtn: controls.sortDirectionBtn,
        statusFilterSelect: controls.status.select,
        titleFilterInput: controls.titleFilter.input,
    };
}

/**
 * Creates a standard `<option>` element.
 * @param value - Option value attribute.
 * @param label - Visible option label text.
 * @returns Configured option node.
 */
export function createOption(value: string, label: string): HTMLOptionElement {
    return createOptionNode(value, label);
}

/**
 * Builds and inserts books toolbar controls, returning resolved control refs.
 * @param toolbar - Toolbar root element.
 * @returns Toolbar control references used by controller wiring.
 */
export function ensureBooksToolbarControls(
    toolbar: HTMLElement,
): ReturnType<typeof toolbarControlRefs> {
    const WRAP = createControlsWrap(toolbar);
    const CONTROLS = toolbarControls();
    replaceToolbarChildren(WRAP, CONTROLS);
    return toolbarControlRefs(CONTROLS);
}

/** Accessible ranked search dropdown for all books in the local library. */
import type {
    Book,
    SyncLibrarySearchOptions,
} from "@reading-schedule/contracts";
import { uid } from "../dom.ts";
import { syncFloatingMenu } from "../floating_menu.ts";
import { syncElement } from "./dom.ts";
import { rankSyncLibrary } from "./matching.ts";
import { bindSyncSearchKeys } from "./search-keys.ts";

const MAX_SEARCH_RESULTS = 20;
type SearchNodes = ReturnType<typeof searchNodes>;

/** Creates the input and its hidden listbox with unique accessible associations. */
function searchNodes(title: string) {
    const ROOT = syncElement("div");
    ROOT.className = "sync-library-search";
    const INPUT = syncElement("input");
    INPUT.type = "search";
    INPUT.placeholder = "Search library by title or author";
    INPUT.setAttribute("aria-label", `Search library for ${title}`);
    const RESULTS = syncElement("ul");
    RESULTS.id = `sync-library-${uid()}`;
    RESULTS.className = "menu sync-library-results";
    RESULTS.hidden = true;
    RESULTS.setAttribute("role", "listbox");
    RESULTS.setAttribute("aria-label", "Matching library books");
    configureInput(INPUT, RESULTS.id);
    ROOT.append(INPUT, RESULTS);
    const STATE: { activeIndex: number; matches: Book[] } = {
        activeIndex: 0,
        matches: [],
    };
    return { input: INPUT, results: RESULTS, root: ROOT, state: STATE };
}

/** Connects the combobox input to its listbox. */
function configureInput(input: HTMLInputElement, resultsId: string): void {
    input.setAttribute("role", "combobox");
    input.setAttribute("aria-autocomplete", "list");
    input.setAttribute("aria-controls", resultsId);
    input.setAttribute("aria-expanded", "false");
    input.setAttribute("autocomplete", "off");
}

/** Preserves input focus when picking with a mouse and selects on click. */
function resultOption(
    book: Book,
    nodes: SearchNodes,
    options: SyncLibrarySearchOptions,
): HTMLLIElement {
    const ITEM = syncElement("li");
    ITEM.className = "menu-option menu-option-inline";
    const TEXT = syncElement("span");
    const TITLE = syncElement("span", book.title);
    TITLE.className = "menu-option-title";
    const AUTHOR = syncElement("span", book.author || "Unknown author");
    AUTHOR.className = "menu-option-meta";
    TEXT.append(TITLE, AUTHOR);
    ITEM.append(TEXT);
    ITEM.setAttribute("role", "option");
    ITEM.addEventListener("mousedown", (event) => {
        event.preventDefault();
    });
    ITEM.addEventListener("click", () => {
        chooseBook(nodes, options, book);
    });
    return ITEM;
}

/** Typed queries rank as entered; the device title browses with its author as context. */
function searchQuery(
    typed: string,
    options: SyncLibrarySearchOptions,
): Parameters<typeof rankSyncLibrary> {
    if (typed !== "") {
        return [typed, options.getBooks()];
    }
    return [options.title, options.getBooks(), { author: options.author }];
}

/** Shows ranked results directly below the query instead of modifying the match selector. */
function showResults(
    nodes: SearchNodes,
    options: SyncLibrarySearchOptions,
): void {
    const NODES = nodes;
    NODES.state.matches = rankSyncLibrary(
        ...searchQuery(NODES.input.value, options),
    )
        .slice(0, MAX_SEARCH_RESULTS)
        .map((match) => match.book);
    NODES.state.activeIndex = 0;
    NODES.results.replaceChildren(
        ...NODES.state.matches.map((book) =>
            resultOption(book, NODES, options),
        ),
    );
    if (NODES.state.matches.length === 0) {
        const EMPTY = syncElement("li", "No matching library books");
        EMPTY.className = "menu-option menu-option-inline";
        NODES.results.append(EMPTY);
    }
    NODES.results.hidden = false;
    NODES.input.setAttribute("aria-expanded", "true");
    syncFloatingMenu(NODES.results, NODES.input, true);
    highlightResult(NODES, false);
}

/** Keeps the active result visible and reflected in screen-reader selection state. */
function highlightResult(nodes: SearchNodes, scroll: boolean): void {
    const ITEMS =
        nodes.results.querySelectorAll<HTMLLIElement>('[role="option"]');
    for (const [INDEX, ITEM] of ITEMS.entries()) {
        ITEM.id = `${nodes.results.id}-${INDEX}`;
        const IS_ACTIVE = INDEX === nodes.state.activeIndex;
        ITEM.setAttribute("aria-selected", String(IS_ACTIVE));
        ITEM.classList.toggle("is-active", IS_ACTIVE);
    }
    const ACTIVE = ITEMS[nodes.state.activeIndex];
    nodes.input.setAttribute("aria-activedescendant", ACTIVE?.id ?? "");
    if (scroll && ACTIVE !== undefined) {
        ACTIVE.scrollIntoView({ block: "nearest" });
    }
}

/** Closes the dropdown without dismissing the surrounding sync dialog. */
function hideResults(nodes: SearchNodes): void {
    const NODES = nodes;
    syncFloatingMenu(NODES.results, NODES.input, false);
    NODES.results.hidden = true;
    NODES.input.setAttribute("aria-expanded", "false");
    NODES.input.setAttribute("aria-activedescendant", "");
}

/** Confirms one result and reflects its title in the search field. */
function chooseBook(
    nodes: SearchNodes,
    options: SyncLibrarySearchOptions,
    book: Book,
): void {
    const NODES = nodes;
    NODES.input.value = book.title;
    options.onPick(book);
    hideResults(NODES);
}

/** Wraps arrow navigation through the current result list. */
function moveResult(nodes: SearchNodes, step: number): void {
    const STATE = nodes.state;
    if (STATE.matches.length === 0) {
        return;
    }
    STATE.activeIndex =
        (STATE.activeIndex + step + STATE.matches.length) %
        STATE.matches.length;
    highlightResult(nodes, true);
}

/** Binds pointer, query, and keyboard interactions without global event listeners. */
function bindSearch(
    nodes: SearchNodes,
    options: SyncLibrarySearchOptions,
): void {
    nodes.input.addEventListener("input", () => {
        showResults(nodes, options);
    });
    nodes.input.addEventListener("focus", () => {
        showResults(nodes, options);
    });
    nodes.root.addEventListener("focusout", () => {
        hideResults(nodes);
    });
    bindSyncSearchKeys(nodes.input, {
        close: () => {
            hideResults(nodes);
        },
        isOpen: () => !nodes.results.hidden,
        move: (step) => {
            moveResult(nodes, step);
        },
        open: () => {
            showResults(nodes, options);
        },
        pick: () => {
            pickActiveResult(nodes, options);
        },
    });
}

/** Ignores Enter on an empty list and confirms a real result otherwise. */
function pickActiveResult(
    nodes: SearchNodes,
    options: SyncLibrarySearchOptions,
): void {
    const BOOK = nodes.state.matches[nodes.state.activeIndex];
    if (BOOK !== undefined) {
        chooseBook(nodes, options, BOOK);
    }
}

/** Returns a self-contained combobox for the current library. */
export function createSyncLibrarySearch(options: SyncLibrarySearchOptions) {
    const NODES = searchNodes(options.title);
    bindSearch(NODES, options);
    return { element: NODES.root, input: NODES.input, results: NODES.results };
}

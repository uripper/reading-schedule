/** Renders suggested or manually searched library matches with progress approval. */
import type {
    Book,
    SyncImportChoice,
    SyncReviewEntry,
} from "@reading-schedule/contracts";
import { syncButton, syncElement, syncIcon } from "./dom.ts";
import { createSyncMatchPicker } from "./match-picker.ts";
import { assessSyncProgress } from "./model.ts";
import { syncRecordName, syncReviewConflicts } from "./review-conflicts.ts";
import { createSyncProgress } from "./review-progress.ts";
import { createSyncSessionControl } from "./review-session.ts";
type RowNodes = ReturnType<typeof createRowNodes>;

/** Names the source book beside the checkbox that approves it. */
function sourceLabelNode(record: SyncReviewEntry["record"]) {
    const LABEL = syncElement("label");
    LABEL.className = "sync-row-source";
    const CHECK = syncElement("input");
    CHECK.type = "checkbox";
    const NAME = syncElement("span");
    const TITLE = syncElement("span", record.title);
    TITLE.className = "book-name sync-row-title";
    NAME.append(TITLE);
    if (record.author !== undefined) {
        const AUTHOR = syncElement("span", record.author);
        AUTHOR.className = "hint-text";
        NAME.append(AUTHOR);
    }
    LABEL.append(CHECK, NAME);
    return { check: CHECK, label: LABEL };
}

function textNode(className: string): HTMLParagraphElement {
    const NODE = syncElement("p");
    NODE.className = className;
    return NODE;
}

function groupNode(
    className: string,
    ...nodes: readonly HTMLElement[]
): HTMLDivElement {
    const GROUP = syncElement("div");
    GROUP.className = className;
    GROUP.append(...nodes);
    return GROUP;
}

/** Constructs the source label, library search, and selection controls. */
function createRowControls(entry: SyncReviewEntry, books: readonly Book[]) {
    const PICKER = createSyncMatchPicker(entry, books);
    const SESSION = createSyncSessionControl(syncRecordName(entry.record));
    return {
        ...sourceLabelNode(entry.record),
        entry,
        footer: groupNode("sync-row-footer", SESSION.element),
        picker: PICKER,
        progress: createSyncProgress(entry.record),
        reason: textNode("sync-row-reason"),
        session: SESSION,
    };
}

/** Groups the source controls in a single review row. */
function createRowNodes(entry: SyncReviewEntry, books: readonly Book[]) {
    const ROW = syncElement("li");
    ROW.className = "item sync-row";
    const CONTROLS = createRowControls(entry, books);
    const { picker: PICKER, progress: PROGRESS } = CONTROLS;
    ROW.append(
        CONTROLS.label,
        PROGRESS.cover,
        PROGRESS.figures,
        CONTROLS.reason,
        groupNode("sync-row-match", PICKER.select, PICKER.search),
        CONTROLS.footer,
    );
    return { ...CONTROLS, row: ROW };
}

/** Exposes approval actions while leaving uncertain matches unchecked. */
export function createSyncReviewRow(
    entry: SyncReviewEntry,
    books: readonly Book[] = entry.matches,
) {
    const NODES = createRowNodes(entry, books);
    NODES.picker.select.addEventListener("change", () => {
        refreshRow(NODES, false);
    });
    NODES.check.addEventListener("change", () => {
        reflectChoice(NODES);
    });
    refreshRow(NODES, true);
    return rowController(NODES);
}

/** Exposes only row actions needed by the enclosing review. */
function rowController(nodes: RowNodes) {
    const NODES = nodes;
    return {
        bindActions: (actions: { add(): void; ignore(): void }): void => {
            appendActions(NODES, actions);
        },
        conflicts: (records: SyncReviewEntry["conflictingRecords"]): void => {
            updateConflicts(NODES, records);
        },
        dismiss: (): void => {
            dismissRow(NODES);
        },
        element: NODES.row,
        matchId: (): string => activeMatchId(NODES),
        observeMatch: (handler: () => void): void => {
            NODES.picker.select.addEventListener("change", handler);
        },
        record: NODES.entry.record,
        registerBook: (book: Book): void => {
            NODES.picker.registerBook(book);
        },
        setBook: (book: Book): void => {
            setAddedBook(NODES, book);
        },
        ...approvalControls(NODES),
    };
}

/** Groups approval controls shared by individual and bulk review actions. */
function approvalControls(nodes: RowNodes) {
    const NODES = nodes;
    return {
        choice: (): SyncImportChoice[] => rowChoice(NODES),
        refresh: (): void => {
            refreshApproval(NODES);
        },
        selectSafe: (selected: boolean): void => {
            selectRow(NODES, selected);
        },
    };
}

/** Hidden ignored rows no longer compete for a library match. */
function activeMatchId(nodes: RowNodes): string {
    if (nodes.row.hidden) {
        return "";
    }
    return nodes.picker.select.value;
}

/** Refreshes conflict details without clearing the user's approval checkbox. */
function updateConflicts(
    nodes: RowNodes,
    records: SyncReviewEntry["conflictingRecords"],
): void {
    const ENTRY = nodes.entry;
    ENTRY.conflictingRecords = records;
    ENTRY.requiresSourceReview = records.length > 0;
    const BOOK = nodes.picker.selectedBook();
    if (BOOK !== undefined) {
        renderMatchedBook(nodes, BOOK);
    }
    reflectChoice(nodes);
}

/** Session entry and the pictured progress follow this book's approval. */
function reflectChoice(nodes: RowNodes): void {
    const APPROVED = nodes.check.checked && !nodes.check.disabled;
    nodes.row.classList.toggle("is-selected", APPROVED);
    nodes.session.setEnabled(APPROVED);
    nodes.progress.show(nodes.picker.selectedBook(), APPROVED);
}

/** Keeps add and ignore available even when a progress change cannot be applied. */
function appendActions(
    nodes: RowNodes,
    actions: { add(this: void): void; ignore(this: void): void },
): void {
    const ACTIONS = syncElement("div");
    ACTIONS.className = "sync-row-actions";
    const ADD = syncButton("Add book", actions.add);
    const IGNORE = syncButton("Ignore", actions.ignore);
    IGNORE.classList.add("btn-danger");
    IGNORE.prepend(syncIcon("x"));
    ACTIONS.append(ADD, IGNORE);
    nodes.footer.append(ACTIONS);
}

/** Resets approval after any manual match or query change. */
function refreshRow(nodes: RowNodes, initial: boolean): void {
    const NODES = nodes;
    const BOOK = NODES.picker.selectedBook();
    NODES.check.checked = false;
    NODES.check.disabled = true;
    NODES.reason.textContent = "";
    if (BOOK !== undefined) {
        renderMatchedBook(NODES, BOOK);
        NODES.check.checked = initial && isSafeChoice(NODES);
    }
    reflectChoice(NODES);
}

/** Displays only the warnings relevant to the chosen book. */
function renderMatchedBook(nodes: RowNodes, book: Book): void {
    const NODES = nodes;
    const ASSESSMENT = assessSyncProgress(NODES.entry.record, book);
    NODES.reason.textContent = syncReviewConflicts(
        NODES.entry,
        book,
        ASSESSMENT,
    );
    NODES.check.disabled =
        ASSESSMENT.kind === "blocked" || ASSESSMENT.kind === "unchanged";
}

/** Select all includes only clear suggestions without progress conflicts. */
function isSafeChoice(nodes: RowNodes): boolean {
    const BOOK = nodes.picker.selectedBook();
    return (
        BOOK !== undefined &&
        BOOK.book_id === nodes.entry.suggestedBookId &&
        !nodes.entry.requiresSourceReview &&
        !nodes.entry.requiresMatchReview &&
        canApproveSuggestion(nodes.entry, BOOK)
    );
}

/** Equal progress is a valid association confirmation without rewriting reading history. */
function canApproveSuggestion(entry: SyncReviewEntry, book: Book): boolean {
    const KIND = assessSyncProgress(entry.record, book).kind;
    return KIND === "ready" || KIND === "link";
}

/** Uses explicitly checked matches, including books found through search. */
function rowChoice(nodes: RowNodes): SyncImportChoice[] {
    if (nodes.check.disabled || nodes.row.hidden || !nodes.check.checked) {
        return [];
    }
    const CHOICE: SyncImportChoice = {
        bookId: nodes.picker.select.value,
        record: nodes.entry.record,
    };
    const MINUTES = nodes.session.minutes();
    if (MINUTES !== undefined) {
        CHOICE.sessionMinutes = MINUTES;
    }
    return [CHOICE];
}

/** Select all checks safe rows without clearing individually approved conflicts. */
function selectRow(nodes: RowNodes, selected: boolean): void {
    const NODES = nodes;
    if (!selected) {
        NODES.check.checked = false;
        reflectChoice(NODES);
        return;
    }
    if (isSafeChoice(NODES)) {
        NODES.check.checked = true;
    }
    reflectChoice(NODES);
}

/** Excluded rows cannot contribute hidden selections to a later import. */
function dismissRow(nodes: RowNodes): void {
    const NODES = nodes;
    NODES.row.hidden = true;
    NODES.check.checked = false;
    NODES.picker.select.dispatchEvent(new Event("change"));
}

/** Keeps deliberate checkmarks when nested actions finish. */
function refreshApproval(nodes: RowNodes): void {
    const NODES = nodes;
    const CHECKED = NODES.check.checked;
    refreshRow(NODES, false);
    NODES.check.checked = CHECKED && !NODES.check.disabled;
    reflectChoice(NODES);
}

/** Selects and approves the book just saved through the normal form. */
function setAddedBook(nodes: RowNodes, book: Book): void {
    const NODES = nodes;
    NODES.picker.addBook(book);
    NODES.check.checked = !NODES.check.disabled;
    reflectChoice(NODES);
}

import type {
    Book,
    BookGroup,
    BookGroupBy,
    BookInput,
    BookStatusFilter,
    SortBy,
    SortDirection,
} from "./types_books.ts";
import type { PlannerScheduleRow } from "./types_planner.ts";

export interface DialogFocusBinding {
    closeAndReturnFocus(): void;
    focusInitialTarget(): void;
    rememberOpener(): void;
}

export type SortComparator = (
    leftBook: Book,
    rightBook: Book,
    finishDateByBookId: Record<string, string>,
) => number;

export interface BookFormRefs {
    afterBookInput: HTMLInputElement;
    afterBookResults: HTMLElement;
    applyScheduledDaysToShelfInput: HTMLInputElement;
    author: HTMLInputElement;
    blockedByInput: HTMLInputElement;
    bookId: HTMLInputElement;
    cancelBtn: HTMLButtonElement;
    /** Selected collections, shown as removable chips under the search box. */
    collectionChips: HTMLElement;
    /** Combobox that searches existing collections or names a new one. */
    collectionInput: HTMLInputElement;
    collectionResults: HTMLElement;
    collectionsField: HTMLElement;
    coverLocal: HTMLInputElement;
    coverPanel: HTMLElement;
    coverPreview: HTMLImageElement;
    coverUploadInput: HTMLInputElement;
    coverUrl: HTMLInputElement;
    deadlineInput: HTMLInputElement;
    dialog: HTMLDialogElement;
    dialogTitle: HTMLElement;
    difficultyInput: HTMLInputElement;
    finishedAtField: HTMLElement;
    finishedAtInput: HTMLInputElement;
    form: HTMLFormElement;
    lookupMeta: HTMLElement;
    maxMinutesInput: HTMLInputElement;
    pagesReadInput: HTMLInputElement;
    pagesTotalInput: HTMLInputElement;
    priorityInput: HTMLInputElement;
    progressInput: HTMLInputElement;
    readAgainBtn: HTMLButtonElement;
    saveBtn: HTMLButtonElement;
    scheduledDaysField: HTMLElement;
    searchInput: HTMLInputElement;
    searchResults: HTMLElement;
    seriesPriorityBtn: HTMLButtonElement;
    seriesPriorityField: HTMLElement;
    shelfPromptDialog: HTMLDialogElement;
    shelfPromptForm: HTMLFormElement;
    shelfPromptInput: HTMLInputElement;
    shelfSelectInput: HTMLSelectElement;
    statusSelectInput: HTMLSelectElement;
    /** Persistent assertive error area independent of book lookup feedback. */
    submitError: HTMLElement;
    titleInput: HTMLInputElement;
    wordsInput: HTMLInputElement;
}

/**
 * Kind of collection combobox row: an existing collection, the "Create
 * <typed name>" action, or the always-present "New collection…" action.
 */
export type CollectionOptionKind = "existing" | "create" | "new";

/** Characters of a name that matched the search, as a half-open range. */
export interface TextMatchRange {
    end: number;
    start: number;
}

/** A search hit: where it is in the original text and how well it ranks. */
export interface TextMatch {
    range: TextMatchRange;
    /** Lower sorts first: a word-start hit outranks a mid-word one. */
    rank: number;
}

/** One row in the collection combobox. */
export interface CollectionOption {
    kind: CollectionOptionKind;
    /** Matched characters to highlight, or `null` when nothing was typed. */
    match: TextMatchRange | null;
    /** Collection name; the typed name for "create", empty for "new". */
    name: string;
    /** Whether the book is already in this collection. */
    selected: boolean;
}

/** Collection combobox state; the chosen names live in the chip list. */
export interface CollectionPickerState {
    activeIndex: number;
    available: string[];
    /** Chips shown when the form opened; mass edit saves the difference. */
    initial: string[];
    /** Set after choosing "New collection…" with nothing typed yet. */
    naming: boolean;
    open: boolean;
    options: CollectionOption[];
}

export interface BookDialogOptions {
    getBooks?(): Book[];
    /**
     * Asks to remove a book (with confirmation) from the edit dialog.
     * Resolves `true` when the book was removed.
     */
    onRemove?: (bookId: string) => Promise<boolean>;
}

export interface LookupControl {
    clearResults(this: void): void;
}

export interface AfterBookPickerControl {
    openForBook(book: Book | null): void;
}

export interface OpenDialogOptions {
    bulkBookIds?: string[];
    /** Collection preselected for a new book, e.g. the active Library filter. */
    defaultCollection?: string;
    defaultShelf?: string;
    /** Prefills a new book without changing the dialog into edit mode. */
    initialBook?: Book;
    mode?: "single" | "bulk";
    navigationBookIds?: string[];
}

export interface OpenBookDialogArgs {
    afterBookPicker: AfterBookPickerControl;
    book: Book | null;
    dialogFocus: DialogFocusBinding;
    dialogOptions: OpenDialogOptions;
    getBooks(): Book[];
    lookupControl: LookupControl;
    refs: BookFormRefs;
}

export interface BookSubmitPayload {
    /** Gives every unread book in the series this book's priority. */
    applyPriorityToSeries?: boolean;
    applyScheduledDaysToShelf: boolean;
    book: Book;
}

/** Collections a mass edit adds to, or removes from, every selected book. */
export interface CollectionChanges {
    added: string[];
    removed: string[];
}

export interface BulkBookSubmitPayload {
    bookIds: string[];
    /** Applied per book, so collections only some books share are kept. */
    collectionChanges?: CollectionChanges;
    type: "bulk_books";
    updates: BookInput;
}

export type BookDialogSubmitPayload = BookSubmitPayload | BulkBookSubmitPayload;

export interface ProgressSyncRefs {
    pagesReadInput: HTMLInputElement;
    pagesTotalInput: HTMLInputElement;
    progressInput: HTMLInputElement;
}

export interface OptionDefinition {
    label: string;
    value: string;
}

/** What the After Book picker knows about the book being edited. */
export interface AfterBookRankContext {
    /** Collections currently chosen in the form. */
    collections: string[];
    /** Ids that must not be offered: the book itself and cycle-makers. */
    excludedIds: ReadonlySet<string>;
    /** Shelf currently chosen in the form; empty when unshelved. */
    shelf: string;
}

export interface PickerState {
    activeIndex: number;
    currentBookId: string;
    filtered: Book[];
    options: Book[];
    selectedBookId: string;
}

export interface BindingArgs {
    clearResults(this: void): void;
    clearSelection(this: void): void;
    refreshFiltered(clearChangedSelection: boolean): void;
    refs: BookFormRefs;
    render(): void;
    selectBook(book: Book | null | undefined): void;
    state: PickerState;
}

export type GetBooks = () => Book[];

export interface AfterBookPicker {
    openForBook(book?: Book | null): void;
}

export interface HoloPointerVars {
    bgShiftX: string;
    bgShiftY: string;
    pointerX: string;
    pointerY: string;
}

export interface CardNavigationActions {
    onEstimatedFinishNavigate(dateKey: string): void;
}

export interface CardHandlers {
    onEdit(this: void, bookId: string): void;
    onMassEditSelection?(bookId: string, selected: boolean): void;
}

export interface BookMassEditOptions {
    active: boolean;
    onBookSelectionChange(this: void, bookId: string, selected: boolean): void;
    selectedBookIds: ReadonlySet<string>;
}

export interface CardRenderContext extends CardNavigationActions {
    finishDateByBookId: Record<string, string>;
    massEdit?: BookMassEditOptions;
    showBlockerMeta: boolean;
    showShelfMeta: boolean;
    showWordCount: boolean;
    titleById: Record<string, string>;
}

export interface ScrollSettleState {
    lastLeft: number;
    lastTop: number;
    stableFrames: number;
    startedAtMs: number;
}

export interface RenderBookGridOptions {
    allBooks?: Book[];
    books: Book[];
    empty: HTMLElement;
    finishDateByBookId?: Record<string, string>;
    grid: HTMLElement;
    groups?: BookGroup[];
    massEdit?: BookMassEditOptions;
    onEdit(this: void, bookId: string): void;
    onEstimatedFinishNavigate(dateKey: string): void;
    showBlockerMeta?: boolean;
    showShelfMeta?: boolean;
    showWordCount?: boolean;
}

export interface StatusGroupDefinition {
    label: string;
    statuses: string[];
}

export interface BindBooksUIOptions {
    onEstimatedFinishNavigate?(this: void, dateKey: string): void;
}

export interface BooksControllerRefs {
    addBtn: HTMLButtonElement | null;
    collectionFilterSelect: HTMLSelectElement | null;
    empty: HTMLElement | null;
    grid: HTMLElement | null;
    groupBySelect: HTMLSelectElement | null;
    shelfFilterSelect: HTMLSelectElement | null;
    sortBySelect: HTMLSelectElement | null;
    sortDirectionBtn: HTMLButtonElement | null;
    statusFilterSelect: HTMLSelectElement | null;
    titleFilterInput: HTMLInputElement | null;
    toolbar: HTMLElement | null;
}

/** Library hooks needed to remove a book from outside the grid. */
export interface RemoveBookDeps {
    findBook(bookId: string): Book | null;
    getBooks(): Book[];
    onRemoved(nextBooks: Book[]): void;
}

export interface BookDialogController {
    open(book?: Book | null, options?: OpenDialogOptions): void;
}

export interface BooksViewState {
    collectionFilter: string;
    groupBy: BookGroupBy;
    shelfFilter: string;
    sortBy: SortBy;
    sortDirection: SortDirection;
    statusFilter: BookStatusFilter;
    titleFilter: string;
}

export interface BindToolbarEventsArgs {
    refs: BooksControllerRefs;
    rerender(this: void): void;
    viewState: BooksViewState;
}

export interface RenderableBooksRefs {
    collectionFilterSelect: HTMLSelectElement;
    empty: HTMLElement;
    grid: HTMLElement;
    groupBySelect: HTMLSelectElement;
    shelfFilterSelect: HTMLSelectElement;
    sortBySelect: HTMLSelectElement;
    sortDirectionBtn: HTMLButtonElement;
    statusFilterSelect: HTMLSelectElement;
}

export interface RenderBooksControllerArgs {
    books: Book[];
    dialog: BookDialogController | null;
    findBook(bookId: string): Book | null;
    massEdit?: BookMassEditOptions & {
        syncVisibleBooks(books: Book[]): void;
    };
    onBooksChanged(): void;
    onEstimatedFinishNavigate(dateKey: string): void;
    refs: BooksControllerRefs;
    rerender(this: void): void;
    scheduleRows: PlannerScheduleRow[];
    setBooks(nextBooks: Book[]): void;
    viewState: BooksViewState;
}

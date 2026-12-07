/** Shared review contracts for user-approved imports from any sync provider. */
import type { SyncImportChoice, SyncRecord } from "../sync.ts";
import type {
    BlockedDayBookState,
    PlannerResultState,
    ScheduleCompletionState,
} from "./types_app_shared.ts";
import type { Book } from "./types_books.ts";
import type { PlannerSettings } from "./types_planner.ts";

/** Schedule fields staged together when a sync also records completed reading time. */
export interface SyncSessionState
    extends BlockedDayBookState, PlannerResultState, ScheduleCompletionState {}

/** Accepted source choices and library metadata used to log their completed sessions. */
export interface SyncSessionImport {
    books: readonly Book[];
    choices: readonly SyncImportChoice[];
    settings: PlannerSettings;
}

export interface SyncReviewEntry {
    conflictingRecords: SyncRecord[];
    matches: Book[];
    matchKind: "linked" | "exact" | "fuzzy" | "none";
    record: SyncRecord;
    requiresMatchReview: boolean;
    requiresSourceReview: boolean;
    suggestedBookId: string | null;
}

export interface SyncLibraryMatch {
    book: Book;
    score: number;
}

/**
 * A normalized text with the sets sync similarity scoring reads, built once
 * so a text can be scored against many others without rebuilding them.
 */
export interface PreparedSyncText {
    grams: ReadonlySet<string>;
    text: string;
    words: ReadonlySet<string>;
}

/** One library book with its title and author prepared for sync matching. */
export interface IndexedSyncBook {
    authorNames: readonly PreparedSyncText[];
    authorText: PreparedSyncText;
    book: Book;
    title: PreparedSyncText;
}

/** Library prepared once per sync import or search; never kept between them. */
export interface SyncLibraryIndex {
    /** Books in library order with their prepared text. */
    books: readonly IndexedSyncBook[];
    /** Books by normalized title, in library order. */
    byTitle: ReadonlyMap<string, readonly Book[]>;
    /** Books linked to each source, in library order. */
    bySource: ReadonlyMap<string, readonly Book[]>;
}

export interface SyncReviewPresentation {
    addBook(record: SyncRecord): Promise<Book | null>;
    apply(this: void, choices: SyncImportChoice[]): Promise<string>;
    books: readonly Book[];
    entries: readonly SyncReviewEntry[];
    ignore(this: void, record: SyncRecord): Promise<boolean>;
    invalidRows: number;
    /** Names the source in the title, comparisons, and errors, such as "Kobo". */
    sourceLabel: string;
}

export interface SyncLibrarySearchOptions {
    author?: string;
    getBooks(): readonly Book[];
    onPick(this: void, book: Book): void;
    title: string;
}

export interface SyncImportStore {
    changed(): void;
    flush(): Promise<boolean>;
    getBooks(): Book[];
    replaceBooks(books: Book[]): void;
    save(): Promise<boolean>;
    /** Stages completed sessions for accepted choices; returns rollback for a failed save. */
    stageSessions?(choices: readonly SyncImportChoice[]): () => void;
}

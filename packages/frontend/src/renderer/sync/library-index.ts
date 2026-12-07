/**
 * Library text prepared once for sync matching.
 *
 * Matching normalizes titles and authors (Unicode folding plus several regex
 * passes) and builds similarity sets. Doing that per record and per book made
 * an import of R records against B books normalize every book R times. The
 * index does it once per book, and answers the linked-source and exact-title
 * checks with map lookups instead of scanning the library for each record.
 * It is built per import or search, never kept, so it cannot go stale when
 * the library changes.
 */
import type {
    Book,
    IndexedSyncBook,
    SyncLibraryIndex,
    SyncRecord,
} from "@reading-schedule/contracts";

import { preparedAuthorNames } from "./author-match.ts";
import { normalizeSyncTitle, prepareSyncText } from "./match-score.ts";

/** Identifies a source the way `isSameSyncSource` compares it. */
export function syncSourceKey(
    source: Pick<SyncRecord, "provider" | "sourceId">,
): string {
    return JSON.stringify([source.provider, source.sourceId]);
}

/** Prepares one book's title and author text. */
function indexedBook(book: Book): IndexedSyncBook {
    return {
        authorNames: preparedAuthorNames(book.author),
        authorText: prepareSyncText(normalizeSyncTitle(book.author)),
        title: prepareSyncText(normalizeSyncTitle(book.title)),
        book,
    };
}

/** Adds a book to the list kept under a key, creating the list when needed. */
function appendBook(map: Map<string, Book[]>, key: string, book: Book): void {
    const BOOKS = map.get(key);
    if (BOOKS === undefined) {
        map.set(key, [book]);
        return;
    }
    BOOKS.push(book);
}

/** Source keys a book links to, once each even if it has repeated links. */
function linkedSourceKeys(book: Book): Set<string> {
    return new Set((book.sync_links ?? []).map((link) => syncSourceKey(link)));
}

/** Prepares every book once; linear in the size of the library. */
export function syncLibraryIndex(books: readonly Book[]): SyncLibraryIndex {
    const BY_TITLE = new Map<string, Book[]>();
    const BY_SOURCE = new Map<string, Book[]>();
    const ENTRIES = books.map(indexedBook);
    for (const ENTRY of ENTRIES) {
        appendBook(BY_TITLE, ENTRY.title.text, ENTRY.book);
        for (const KEY of linkedSourceKeys(ENTRY.book)) {
            appendBook(BY_SOURCE, KEY, ENTRY.book);
        }
    }
    return { books: ENTRIES, bySource: BY_SOURCE, byTitle: BY_TITLE };
}

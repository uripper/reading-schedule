/** Pictures what approving a synced book does: its cover and the progress on each side. */
import type { Book, SyncRecord } from "@reading-schedule/contracts";
import { bookArtworkIdentity } from "../books/book-artwork-identity.ts";
import { createCover } from "../books/cover-node.ts";
import { bookCoverSrc } from "../books/model-normalize.ts";
import { syncElement } from "./dom.ts";
import { syncProviderLabel } from "./links.ts";
import { syncReadDateLabel } from "./review-conflicts.ts";

function coverOf(book: Book | undefined, record: SyncRecord): HTMLElement {
    if (book === undefined) {
        return createCover({ loading: "lazy", src: "", title: record.title });
    }
    return createCover({
        artwork: bookArtworkIdentity(book),
        loading: "lazy",
        src: bookCoverSrc(book),
        title: book.title,
    });
}

/** One side of the comparison: where its progress comes from, above the figure. */
function figureNode(source: string) {
    const PAIR = syncElement("div");
    PAIR.className = "pair sync-row-figure";
    const VALUE = syncElement("dd");
    PAIR.append(syncElement("dt", source), VALUE);
    return { pair: PAIR, value: VALUE };
}

function comparison(record: SyncRecord) {
    const LIST = syncElement("dl");
    LIST.className = "sync-row-figures";
    const LOCAL = figureNode("Bartleby");
    const SOURCE = figureNode(
        `${syncProviderLabel(record.provider)} · ${syncReadDateLabel(record.dateLastRead)}`,
    );
    SOURCE.value.textContent = `${record.percentRead}%`;
    LIST.append(LOCAL.pair, SOURCE.pair);
    return { list: LIST, local: LOCAL, source: SOURCE };
}

/** Shows both positions, and which of them the book will keep. */
function compare(
    nodes: ReturnType<typeof comparison>,
    book: Book | undefined,
    approved: boolean,
): void {
    const { local: LOCAL, source: SOURCE } = nodes;
    LOCAL.pair.hidden = book === undefined;
    LOCAL.value.textContent = `${book?.progress_percent ?? 0}%`;
    LOCAL.pair.classList.toggle("is-kept", !approved);
    SOURCE.pair.classList.toggle("is-kept", approved);
}

/** Creates the cover and compared progress of one review row. */
export function createSyncProgress(record: SyncRecord) {
    const COVER = syncElement("div");
    COVER.className = "sync-row-cover";
    const NODES = comparison(record);
    let shownBookId: string | null = null;
    return {
        cover: COVER,
        figures: NODES.list,
        show: (book: Book | undefined, approved: boolean): void => {
            const BOOK_ID = book?.book_id ?? "";
            if (BOOK_ID !== shownBookId) {
                shownBookId = BOOK_ID;
                COVER.replaceChildren(coverOf(book, record));
            }
            COVER.classList.toggle("is-approved", approved);
            compare(NODES, book, approved);
        },
    };
}

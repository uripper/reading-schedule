import type { Book, OptionDefinition } from "../../types/types.ts";
import {
    COLLECTION_FILTER_ALL,
    COLLECTION_FILTER_NONE,
    NO_COLLECTION_LABEL,
    uniqueCollections,
} from "./collection.ts";
import {
    GROUP_BY_AUTHOR,
    GROUP_BY_FINISH_DATE,
    GROUP_BY_NONE,
    GROUP_BY_SHELF,
    GROUP_BY_TITLE_LETTER,
} from "./grouping.ts";
import {
    SHELF_FILTER_ALL,
    SHELF_FILTER_UNSHELVED,
    uniqueShelves,
} from "./shelf.ts";
import {
    SORT_BY_AUTHOR,
    SORT_BY_DEADLINE,
    SORT_BY_DIFFICULTY,
    SORT_BY_ESTIMATED_FINISH,
    SORT_BY_PAGES_READ,
    SORT_BY_PAGES_TOTAL,
    SORT_BY_PRIORITY,
    SORT_BY_PROGRESS,
    SORT_BY_SHELF,
    SORT_BY_TITLE,
    SORT_BY_WORDS_TOTAL,
} from "./sort.ts";

export const SORT_OPTIONS: OptionDefinition[] = [
    { label: "Estimated finish", value: SORT_BY_ESTIMATED_FINISH },
    { label: "Title", value: SORT_BY_TITLE },
    { label: "Author", value: SORT_BY_AUTHOR },
    { label: "Pages", value: SORT_BY_PAGES_TOTAL },
    { label: "Pages read", value: SORT_BY_PAGES_READ },
    { label: "Words", value: SORT_BY_WORDS_TOTAL },
    { label: "Progress", value: SORT_BY_PROGRESS },
    { label: "Priority", value: SORT_BY_PRIORITY },
    { label: "Difficulty", value: SORT_BY_DIFFICULTY },
    { label: "Deadline", value: SORT_BY_DEADLINE },
    { label: "Shelf", value: SORT_BY_SHELF },
];

export const GROUP_OPTIONS_BASE: OptionDefinition[] = [
    { label: "None", value: GROUP_BY_NONE },
    { label: "Estimated finish", value: GROUP_BY_FINISH_DATE },
    { label: "Title letter", value: GROUP_BY_TITLE_LETTER },
    { label: "Author", value: GROUP_BY_AUTHOR },
];

const GROUP_OPTION_SHELF: OptionDefinition = {
    label: "Shelves",
    value: GROUP_BY_SHELF,
};

/**
 * Returns group-by options adjusted for active shelf filter context.
 * @param shelfFilter - Active shelf filter value.
 * @returns Group option definitions for toolbar render.
 */
export function groupOptionsForShelfFilter(
    shelfFilter: string,
): OptionDefinition[] {
    const OPTIONS = [...GROUP_OPTIONS_BASE];
    if (shelfFilter === SHELF_FILTER_ALL) {
        OPTIONS.splice(1, 0, GROUP_OPTION_SHELF);
    }
    return OPTIONS;
}

/**
 * Builds shelf filter options from known shelves in current book list.
 * @param books - Books to scan for shelf names.
 * @returns Shelf filter option definitions for toolbar render.
 */
export function shelfFilterOptions(books: Book[]): OptionDefinition[] {
    const OPTIONS: OptionDefinition[] = [
        { label: "All shelves", value: SHELF_FILTER_ALL },
        { label: "Unshelved", value: SHELF_FILTER_UNSHELVED },
    ];

    for (const SHELF_NAME of uniqueShelves(books)) {
        OPTIONS.push({ label: SHELF_NAME, value: SHELF_NAME });
    }
    return OPTIONS;
}

/**
 * Builds collection filter options from collections used in the library.
 * @param books - Books to scan for collection names.
 * @returns Collection filter option definitions for toolbar render.
 */
export function collectionFilterOptions(books: Book[]): OptionDefinition[] {
    const OPTIONS: OptionDefinition[] = [
        { label: "All collections", value: COLLECTION_FILTER_ALL },
        { label: NO_COLLECTION_LABEL, value: COLLECTION_FILTER_NONE },
    ];

    for (const COLLECTION_NAME of uniqueCollections(books)) {
        OPTIONS.push({ label: COLLECTION_NAME, value: COLLECTION_NAME });
    }
    return OPTIONS;
}
